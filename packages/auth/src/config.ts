import { obterPrisma } from '@portal/db';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { admin, organization, twoFactor } from 'better-auth/plugins';
import { adminAc, userAc } from 'better-auth/plugins/admin/access';

/** Papel global da equipe WWS (campo `user.role`, plugin `admin`). */
export const PAPEL_SUPER_ADMIN = 'superadmin';

/** Por quantos dias um dispositivo marcado como confiável dispensa o código do 2FA. */
export const DIAS_DISPOSITIVO_CONFIAVEL = 30;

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
