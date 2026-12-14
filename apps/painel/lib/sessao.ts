import 'server-only';
import { obterAuth, PAPEL_SUPER_ADMIN } from '@portal/auth';
import { acessoDoOrgao, obterPrisma } from '@portal/db';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { exigeSegundoFator } from './segundo-fator';

/** Para onde vai quem ainda precisa ativar a verificação em duas etapas. */
export const ATIVAR_SEGUNDO_FATOR = '/conta/seguranca?obrigatorio=1';

/** Sessão da requisição (ou null), memorizada durante a renderização. */
export const obterSessao = cache(async () => {
  // `headers()` primeiro: é ele que marca a página como dinâmica. Se o auth fosse
  // criado antes, o build tentaria pré-renderizar e exigiria banco e segredo.
  const cabecalhos = await headers();
  return obterAuth().api.getSession({ headers: cabecalhos });
});

type SessaoValida = NonNullable<Awaited<ReturnType<typeof obterSessao>>>;

/** Sessão válida, sem exigir a verificação em duas etapas (ex.: a página que a ativa). */
export async function exigirSessao() {
  const sessao = await obterSessao();
  if (!sessao) redirect('/login');
  return sessao;
}

export function ehSuperAdmin(sessao: { user: { role?: string | null } }): boolean {
  return sessao.user.role === PAPEL_SUPER_ADMIN;
}

/** Se o perfil da conta torna a verificação em duas etapas obrigatória. */
export const exigeSegundoFatorPara = cache(async (sessao: SessaoValida): Promise<boolean> => {
  if (ehSuperAdmin(sessao)) return true;
  const vinculos = await obterPrisma().member.findMany({
    where: { userId: sessao.user.id },
    select: { role: true },
  });
  return exigeSegundoFator({ superAdmin: false, papeisNosOrgaos: vinculos.map((v) => v.role) });
});

/** Sessão de quem já ativou a verificação em duas etapas, quando ela é obrigatória para o perfil. */
async function exigirSessaoVerificada() {
  const sessao = await exigirSessao();
  if (!sessao.user.twoFactorEnabled && (await exigeSegundoFatorPara(sessao))) {
    redirect(ATIVAR_SEGUNDO_FATOR);
  }
  return sessao;
}

/** Só a equipe WWS, com 2FA ativo. Para os demais, a rota nem existe (404). */
export async function exigirSuperAdmin() {
  const sessao = await exigirSessao();
  if (!ehSuperAdmin(sessao)) notFound();
  if (!sessao.user.twoFactorEnabled) redirect(ATIVAR_SEGUNDO_FATOR);
  return sessao;
}

/**
 * Sessão com órgão ativo e vínculo conferido no banco a cada requisição: se o
 * vínculo for removido depois do login, o acesso cai na hora. Contrato bloqueado ou
 * encerrado (ou suspenso com o prazo vencido) leva à página do bloqueio, também nas
 * Server Actions.
 */
export async function exigirOrgaoAtivo() {
  const sessao = await exigirSessaoVerificada();
  const orgaoId = sessao.session.activeOrganizationId;
  if (!orgaoId) redirect('/selecionar-orgao');

  const vinculo = await obterPrisma().member.findFirst({
    where: { organizationId: orgaoId, userId: sessao.user.id },
    select: { role: true },
  });
  if (!vinculo) redirect('/selecionar-orgao');
  if ((await acessoDoOrgao(orgaoId)).bloqueado) redirect('/bloqueado');

  return { sessao, orgaoId, papel: vinculo.role };
}
