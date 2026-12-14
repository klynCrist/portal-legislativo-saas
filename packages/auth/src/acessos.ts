import { comOrgao, type DadosDoAcesso, registrarAcesso, registrarAuditoria, rotuloDoPapel } from '@portal/db';
import type { BetterAuthPlugin } from 'better-auth';
// Só o arquivo, não o índice do @portal/ui: os scripts com tsx (criar-superadmin) carregam este módulo.
import { ipDaRequisicao } from '@portal/ui/requisicao';
import { createAuthMiddleware, isAPIError } from 'better-auth/api';

/** Rotas do Better Auth que o painel usa e que deixam registro de acesso. */
const CAMINHOS_REGISTRADOS = new Set([
  '/sign-in/email',
  '/sign-up/email',
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
  '/two-factor/disable',
  '/two-factor/generate-backup-codes',
  '/organization/accept-invitation',
  '/organization/reject-invitation',
]);

/** Cookie do desafio do 2FA no meio do login (`TWO_FACTOR_COOKIE_NAME` do plugin). */
const COOKIE_DO_DESAFIO = 'two_factor';

interface Conta {
  id: string;
  email: string;
  name?: string;
  twoFactorEnabled?: boolean | null;
}

interface VinculoCriado {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
}

/**
 * Registra os acessos às contas (P12 da revisão de 2026-12-14): login (e recusado), senha
 * certa sem o código, código do 2FA recusado, 2FA ligado e desligado, códigos de recuperação,
 * cadastro e convite. Roda depois de cada rota, com o resultado dela, também nas chamadas
 * `auth.api.*`. É plugin, e não `hooks.after` da configuração, porque os ganchos da
 * configuração rodam antes dos plugins: o do 2FA ainda não teria trocado o login por "falta o
 * código". Vai depois do `twoFactor` na lista. Se o registro falhar, o acesso segue: ninguém
 * fica sem entrar no painel porque o registro não gravou (o erro vai para o log do servidor).
 */
export function registroDeAcessos(): BetterAuthPlugin {
  return {
    id: 'registro-de-acessos',
    hooks: { after: [{ matcher: (ctx) => CAMINHOS_REGISTRADOS.has(ctx.path ?? ''), handler: registrarAcessos }] },
  };
}

const registrarAcessos = createAuthMiddleware(async (ctx) => {
  try {
    const retorno = ctx.context.returned;
    const falhou = isAPIError(retorno);
    const novaSessao = ctx.context.newSession as { user: Conta } | null;
    // A sessão de quem pediu, se havia: no login em duas etapas, o código chega sem sessão; na
    // ativação, com ela.
    const anterior = ctx.context.session as { user: Conta } | null;
    // O IP inteiro, como na auditoria do órgão (o do Better Auth corta o IPv6 no /64, que
    // serve ao limite de tentativas, não a um registro de acesso).
    const ip = ctx.headers ? ipDaRequisicao(ctx.headers) : null;
    const navegador = ctx.headers?.get('user-agent') ?? null;
    const registrar = (dados: DadosDoAcesso) => registrarAcesso({ ...dados, ip, navegador });

    /** No meio do login em duas etapas, a conta vem do desafio (cookie assinado). */
    const contaDoDesafio = async (): Promise<Conta | null> => {
      const identificador = await ctx.getSignedCookie(ctx.context.createAuthCookie(COOKIE_DO_DESAFIO).name, ctx.context.secret);
      const desafio = identificador ? await ctx.context.internalAdapter.findVerificationValue(identificador) : null;
      return desafio ? ((await ctx.context.internalAdapter.findUserById(desafio.value)) as Conta | null) : null;
    };

    switch (ctx.path) {
      case '/sign-in/email': {
        const digitado = typeof ctx.body?.email === 'string' ? ctx.body.email : null;
        const conta = novaSessao?.user ?? (digitado ? ((await ctx.context.internalAdapter.findUserByEmail(digitado))?.user as Conta | undefined) : null);
        // A senha conferiu e falta o código do aplicativo: o plugin do 2FA trocou a resposta.
        const faltaOCodigo = (retorno as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect === true;
        const evento = falhou ? 'login_recusado' : faltaOCodigo || !novaSessao ? 'senha_aceita' : 'login';
        await registrar({ evento, usuarioId: conta?.id ?? null, email: conta?.email ?? digitado });
        return;
      }
      case '/sign-up/email': {
        const conta = novaSessao?.user ?? (retorno as { user?: Conta } | null)?.user;
        if (!falhou && conta) await registrar({ evento: 'cadastro', usuarioId: conta.id, email: conta.email });
        return;
      }
      case '/two-factor/verify-totp':
      case '/two-factor/verify-backup-code': {
        if (falhou) {
          const conta = anterior?.user ?? (await contaDoDesafio());
          await registrar({ evento: 'segundo_fator_recusado', usuarioId: conta?.id ?? null, email: conta?.email ?? null });
        } else if (anterior) {
          // Com sessão, o primeiro código confirma a ativação.
          if (!anterior.user.twoFactorEnabled) {
            await registrar({ evento: 'segundo_fator_ativado', usuarioId: anterior.user.id, email: anterior.user.email });
          }
        } else if (novaSessao) {
          await registrar({ evento: 'login', usuarioId: novaSessao.user.id, email: novaSessao.user.email });
        }
        return;
      }
      case '/two-factor/disable':
      case '/two-factor/generate-backup-codes': {
        if (falhou || !anterior) return;
        const evento = ctx.path === '/two-factor/disable' ? 'segundo_fator_desativado' : 'codigos_de_recuperacao_gerados';
        await registrar({ evento, usuarioId: anterior.user.id, email: anterior.user.email });
        return;
      }
      case '/organization/accept-invitation': {
        const vinculo = (retorno as { member?: VinculoCriado } | null)?.member;
        if (falhou || !vinculo) return;
        const conta = (await ctx.context.internalAdapter.findUserById(vinculo.userId)) as Conta | null;
        if (!conta) return;
        await registrar({ evento: 'convite_aceito', usuarioId: conta.id, email: conta.email, orgaoId: vinculo.organizationId });
        // Também no histórico do órgão: o responsável e os administradores veem quem entrou.
        await comOrgao(vinculo.organizationId, (tx) =>
          registrarAuditoria(
            tx,
            vinculo.organizationId,
            { usuarioId: conta.id, nome: conta.name ?? conta.email, email: conta.email, ip },
            {
              acao: 'membro.entrou',
              entidade: 'membro',
              entidadeId: vinculo.id,
              resumo: `Aceitou o convite e entrou na equipe como ${rotuloDoPapel(vinculo.role)}`,
              depois: { papel: vinculo.role },
            },
          ),
        );
        return;
      }
      case '/organization/reject-invitation': {
        const convite = (retorno as { invitation?: { organizationId: string; email: string } } | null)?.invitation;
        if (falhou || !convite) return;
        const conta = anterior?.user ?? ((await ctx.context.internalAdapter.findUserByEmail(convite.email))?.user as Conta | undefined);
        await registrar({ evento: 'convite_recusado', usuarioId: conta?.id ?? null, email: conta?.email ?? convite.email, orgaoId: convite.organizationId });
        return;
      }
    }
  } catch (erro) {
    console.error('[acessos] não foi possível registrar o acesso', erro);
  }
});
