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
