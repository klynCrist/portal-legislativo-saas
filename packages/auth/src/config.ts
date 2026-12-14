import { obterPrisma } from '@portal/db';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { admin, organization, twoFactor } from 'better-auth/plugins';
import { adminAc, userAc } from 'better-auth/plugins/admin/access';
import { registroDeAcessos } from './acessos';

/** Papel global da equipe WWS (campo `user.role`, plugin `admin`). */
export const PAPEL_SUPER_ADMIN = 'superadmin';

/** Por quantos dias um dispositivo marcado como confiável dispensa o código do 2FA. */
export const DIAS_DISPOSITIVO_CONFIAVEL = 30;

/**
 * Rotas dos plugins que ninguém chama pelo navegador. Quem mexe em órgão, convite, vínculo
 * e papel global é o Super Admin, que grava direto no banco (com histórico), e as chamadas
 * `auth.api.*` do servidor não passam por aqui. Abertas, elas deixavam o admin de um órgão
 * convidar contas e trocar papéis sem passar pelo Super Admin e sem registro, mesmo antes de
 * ativar o 2FA (que só as páginas exigem). Vale só o caminho exato, que o Better Auth
 * normaliza ("/admin/./x" é "/admin/x"); variantes codificadas nem chegam ao roteador.
 */
export const ROTAS_FECHADAS = [
  '/organization/create',
  '/organization/update',
  '/organization/delete',
  '/organization/invite-member',
  '/organization/cancel-invitation',
  '/organization/update-member-role',
  '/organization/remove-member',
  '/organization/leave',
  '/admin/ban-user',
  '/admin/create-user',
  '/admin/get-user',
  '/admin/has-permission',
  '/admin/impersonate-user',
  '/admin/list-user-sessions',
  '/admin/list-users',
  '/admin/remove-user',
  '/admin/revoke-user-session',
  '/admin/revoke-user-sessions',
  '/admin/set-role',
  '/admin/set-user-password',
  '/admin/stop-impersonating',
  '/admin/unban-user',
  '/admin/update-user',
];

const QUINZE_MINUTOS = 15 * 60;

async function temConvitePendente(email: string): Promise<boolean> {
  const convite = await obterPrisma().invitation.findFirst({
    where: { email: email.toLowerCase(), status: 'pending', expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  return convite !== null;
}

async function orgaoUnicoDoUsuario(userId: string): Promise<string | null> {
  const vinculos = await obterPrisma().member.findMany({
    where: { userId },
    select: { organizationId: true },
    take: 2,
  });
  return vinculos.length === 1 ? (vinculos[0]?.organizationId ?? null) : null;
}

/**
 * Autenticação do painel (a vitrine nunca importa este pacote).
 * Depois de mudar plugins ou campos, rode `npm run auth:schema` e confira o diff.
 */
export function criarAuth() {
  return betterAuth({
    appName: 'Portal Legislativo',
    database: prismaAdapter(obterPrisma(), { provider: 'postgresql' }),
    emailAndPassword: { enabled: true, minPasswordLength: 12 },
    disabledPaths: ROTAS_FECHADAS,
    // Limite por IP e por rota, em memória (o painel roda num processo só), ligado em
    // produção. O padrão da biblioteca, 3 a cada 10 s, deixava ~25 mil senhas por dia por IP.
    // O login tem folga para a equipe de uma Câmara que sai pelo mesmo IP.
    rateLimit: {
      customRules: {
        '/sign-in/email': { window: QUINZE_MINUTOS, max: 20 },
        '/sign-up/email': { window: 60 * 60, max: 5 },
        '/change-password': { window: QUINZE_MINUTOS, max: 5 },
        '/two-factor/*': { window: QUINZE_MINUTOS, max: 10 },
      },
    },
    advanced: {
      // Atrás da Cloudflare, o IP vem no `cf-connecting-ip` (ela sobrescreve o que o cliente
      // mandar); o `x-forwarded-for` fica para outro proxy. Sem nenhum dos dois, todos caem
      // na mesma conta do limite, por rota.
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for'] },
    },
    databaseHooks: {
      user: {
        create: {
          // Cadastro só por convite. Chamadas internas (contexto nulo), como o
          // script do super admin, não passam pela API e ficam de fora.
          before: async (usuario, contexto) => {
            if (contexto && !(await temConvitePendente(usuario.email))) {
              throw new APIError('FORBIDDEN', {
                message: 'O cadastro no painel é feito só por convite.',
              });
            }
          },
        },
      },
      session: {
        create: {
          // Quem tem um único órgão já entra com ele ativo.
          before: async (sessao) => {
            const orgaoId = await orgaoUnicoDoUsuario(sessao.userId);
            if (orgaoId) return { data: { ...sessao, activeOrganizationId: orgaoId } };
          },
        },
      },
    },
    plugins: [
      // Órgão = organização. Criar, excluir e renomear (o slug é o endereço da
      // vitrine) é só com o Super Admin, que grava direto no banco.
      organization({
        allowUserToCreateOrganization: false,
        disableOrganizationDeletion: true,
        organizationHooks: {
          beforeUpdateOrganization: async () => {
            throw new APIError('FORBIDDEN', {
              message: 'Os dados do órgão são alterados pela equipe WWS.',
            });
          },
        },
      }),
      admin({
        roles: { [PAPEL_SUPER_ADMIN]: adminAc, user: userAc },
        adminRoles: [PAPEL_SUPER_ADMIN],
        defaultRole: 'user',
      }),
      // Obrigatório para super admin e admins de órgão (a exigência fica em apps/painel/lib/sessao.ts).
      twoFactor({ trustDeviceMaxAge: DIAS_DISPOSITIVO_CONFIAVEL * 24 * 60 * 60 }),
      // Login, 2FA, cadastro e convite no registro de acessos (e o convite aceito no histórico
      // do órgão). Depois do `twoFactor`: precisa ver a resposta que ele deu.
      registroDeAcessos(),
      // Grava os cookies de sessão quando a API é chamada em Server Actions. Sempre o último.
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof criarAuth>;
export type Sessao = Auth['$Infer']['Session'];

let instancia: Auth | undefined;

/**
 * Instância única, criada no primeiro uso: o build do Next importa os módulos
 * sem banco nem segredo, então nada pode ser criado na importação.
 */
export function obterAuth(): Auth {
  instancia ??= criarAuth();
  return instancia;
}
