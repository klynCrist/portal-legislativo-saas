import { criarConvite, implantarOrgao, obterPrisma, obterPrismaPlataforma } from '@portal/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarAuth, criarSuperAdmin, PAPEL_SUPER_ADMIN } from '../src';
import { cookiesDe } from './apoio';

const auth = criarAuth();
const ORGAO = 'orgao-auth-teste';
const SENHA = 'senha-de-teste-123';
const ADMIN = 'admin@camara-auth.test';
const SUPER = 'super@wws.test';

async function entrar(email: string): Promise<Headers> {
  const { headers } = await auth.api.signInEmail({
    body: { email, password: SENHA },
    returnHeaders: true,
  });
  return cookiesDe(headers);
}

/** Requisição HTTP pelo handler, como o navegador faria em /api/auth (com a origem do painel). */
function pelaRota(metodo: 'GET' | 'POST', caminho: string, sessao: Headers, corpo?: object): Promise<Response> {
  const headers = new Headers(sessao);
  headers.set('origin', 'http://localhost:3000');
  if (corpo) headers.set('content-type', 'application/json');
  return auth.handler(
    new Request(`http://localhost:3000/api/auth${caminho}`, {
      method: metodo,
      headers,
      body: corpo ? JSON.stringify(corpo) : undefined,
    }),
  );
}

let superAdminId = '';

beforeAll(async () => {
  await implantarOrgao(obterPrismaPlataforma(), {
    id: ORGAO,
    nome: 'Câmara Auth',
    slug: 'camara-auth',
    cnpj: '00.000.000/0000-21',
    uf: 'MT',
    municipio: 'Auth',
  });
  superAdminId = await criarSuperAdmin(auth, { email: SUPER, nome: 'Super', senha: SENHA });
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('cadastro só por convite', () => {
  it('recusa cadastro sem convite', async () => {
    await expect(
      auth.api.signUpEmail({
        body: { email: 'sem-convite@teste.test', password: SENHA, name: 'Sem Convite' },
      }),
    ).rejects.toThrow(/convite/);
  });

  it('recusa cadastro com convite cancelado', async () => {
    const convite = await criarConvite(obterPrismaPlataforma(), {
      orgaoId: ORGAO,
      email: 'cancelado@teste.test',
      papel: 'admin',
      convidadoPorId: superAdminId,
    });
    await obterPrismaPlataforma().invitation.update({
      where: { id: convite.id },
      data: { status: 'canceled' },
    });
    await expect(
      auth.api.signUpEmail({
        body: { email: 'cancelado@teste.test', password: SENHA, name: 'Cancelado' },
      }),
    ).rejects.toThrow(/convite/);
  });

  it('convite, cadastro e aceite: a pessoa vira admin do órgão, já com ele ativo', async () => {
    const convite = await criarConvite(obterPrismaPlataforma(), {
      orgaoId: ORGAO,
      email: 'Admin@Camara-Auth.test',
      papel: 'admin',
      convidadoPorId: superAdminId,
    });
    const { headers } = await auth.api.signUpEmail({
      body: { email: ADMIN, password: SENHA, name: 'Admin da Câmara' },
      returnHeaders: true,
    });
    const sessaoHeaders = cookiesDe(headers);

    await auth.api.acceptInvitation({ body: { invitationId: convite.id }, headers: sessaoHeaders });

    const membro = await obterPrisma().member.findFirst({
      where: { organizationId: ORGAO, user: { email: ADMIN } },
    });
    expect(membro?.role).toBe('admin');
    const sessao = await auth.api.getSession({ headers: sessaoHeaders });
    expect(sessao?.session.activeOrganizationId).toBe(ORGAO);
  });
});

describe('sessão', () => {
  it('quem tem um só órgão entra com ele ativo', async () => {
    const sessao = await auth.api.getSession({ headers: await entrar(ADMIN) });
    expect(sessao?.session.activeOrganizationId).toBe(ORGAO);
  });

  it('o super admin entra com o papel global e sem órgão ativo', async () => {
    const sessao = await auth.api.getSession({ headers: await entrar(SUPER) });
    expect(sessao?.user.role).toBe(PAPEL_SUPER_ADMIN);
    expect(sessao?.session.activeOrganizationId ?? null).toBeNull();
  });

  it('senha errada não entra', async () => {
    await expect(
      auth.api.signInEmail({ body: { email: ADMIN, password: 'senha-errada-000' } }),
    ).rejects.toThrow();
  });
});

describe('o órgão não se autogerencia', () => {
  it('ninguém do órgão cria outro órgão', async () => {
    await expect(
      auth.api.createOrganization({
        body: { name: 'Câmara Nova', slug: 'camara-nova' },
        headers: await entrar(ADMIN),
      }),
    ).rejects.toThrow();
  });

  it('pelo navegador, o admin do órgão não convida, não troca papel nem tira ninguém', async () => {
    const sessao = await entrar(ADMIN);
    const membro = await obterPrisma().member.findFirst({ where: { organizationId: ORGAO, user: { email: ADMIN } } });
    const tentativas: [string, object][] = [
      ['/organization/invite-member', { email: 'intrusa@fora.test', role: 'admin', organizationId: ORGAO }],
      ['/organization/update-member-role', { memberId: membro?.id, role: 'owner', organizationId: ORGAO }],
      ['/organization/remove-member', { memberIdOrEmail: SUPER, organizationId: ORGAO }],
      ['/organization/leave', { organizationId: ORGAO }],
    ];
    for (const [caminho, corpo] of tentativas) {
      const resposta = await pelaRota('POST', caminho, sessao, corpo);
      expect(resposta.status, caminho).toBe(404);
    }
    expect(await obterPrisma().invitation.count({ where: { email: 'intrusa@fora.test' } })).toBe(0);
    expect((await obterPrisma().member.findFirst({ where: { id: membro?.id } }))?.role).toBe('admin');
  });

  it('pelo navegador, nem o super admin usa as rotas do plugin admin (ele grava pelo painel)', async () => {
    const sessao = await entrar(SUPER);
    expect((await pelaRota('GET', '/admin/list-users', sessao)).status).toBe(404);
    // O caminho é normalizado antes da conferência.
    expect((await pelaRota('GET', '/admin/./list-users', sessao)).status).toBe(404);
    expect((await pelaRota('POST', '/admin/set-role', sessao, { userId: superAdminId, role: 'user' })).status).toBe(404);
  });

  it('o aceite do convite, que o painel usa, continua aberto', async () => {
    const resposta = await pelaRota('POST', '/organization/accept-invitation', await entrar(ADMIN), { invitationId: 'nao-existe' });
    expect(resposta.status).not.toBe(404);
    expect(resposta.status).toBeGreaterThanOrEqual(400);
  });

  it('o admin do órgão não muda o slug (endereço da vitrine)', async () => {
    await expect(
      auth.api.updateOrganization({
        body: { organizationId: ORGAO, data: { slug: 'outro-endereco' } },
        headers: await entrar(ADMIN),
      }),
    ).rejects.toThrow(/equipe WWS/);
    const orgao = await obterPrisma().organization.findUnique({ where: { id: ORGAO } });
    expect(orgao?.slug).toBe('camara-auth');
  });
});
