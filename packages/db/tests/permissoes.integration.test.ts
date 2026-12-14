/**
 * P3 e P8 da revisão de 2026-12-14: o que o papel do painel e o da vitrine conseguem fazer
 * direto no banco (como se o processo estivesse comprometido), fora do que as telas oferecem.
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarConvite, implantarOrgao, obterPrisma, obterPrismaPlataforma } from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-permissoes-a';
const B = 'orgao-permissoes-b';
const PESSOA = 'pessoa@permissoes.test';

const painel = new pg.Client({ connectionString: URLS_TESTE.app });
const vitrine = new pg.Client({ connectionString: URLS_TESTE.vitrine });
let pessoaId = '';
let conviteId = '';

/** A mensagem do erro, ou `null` se o comando passou. */
async function erroDe(cliente: pg.Client, sql: string, parametros: unknown[] = []): Promise<string | null> {
  try {
    await cliente.query(sql, parametros);
    return null;
  } catch (erro) {
    return (erro as Error).message;
  }
}

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '43'],
    [B, '44'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  const criar = (email: string) =>
    p.user.create({ data: { id: randomUUID(), name: email, email, emailVerified: true, role: 'user', createdAt: new Date(), updatedAt: new Date() } });
  const super_ = await criar('equipe@permissoes.test');
  pessoaId = (await criar(PESSOA)).id;
  conviteId = (await criarConvite(p, { orgaoId: B, email: PESSOA, papel: 'admin', convidadoPorId: super_.id })).id;
  await painel.connect();
  await vitrine.connect();
});

afterAll(async () => {
  await painel.end();
  await vitrine.end();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('o papel do painel nas contas, órgãos e vínculos (P3)', () => {
  it('não cria, renomeia nem apaga órgão', async () => {
    expect(await erroDe(painel, `UPDATE organization SET slug = 'outro' WHERE id = $1`, [A])).toMatch(/permission denied/);
    expect(await erroDe(painel, `DELETE FROM organization WHERE id = $1`, [A])).toMatch(/permission denied/);
    expect(await erroDe(painel, `INSERT INTO organization (id, name, slug, "createdAt") VALUES ('x', 'X', 'x', now())`)).toMatch(/permission denied/);
  });

  it('não promove ninguém a super admin, nem cria conta com papel global', async () => {
    expect(await erroDe(painel, `UPDATE "user" SET role = 'superadmin' WHERE id = $1`, [pessoaId])).toMatch(/permission denied/);
    const inserir = (papel: string) =>
      erroDe(painel, `INSERT INTO "user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt") VALUES ($1, 'X', $2, true, $3, now(), now())`, [
        randomUUID(),
        `${randomUUID()}@permissoes.test`,
        papel,
      ]);
    expect(await inserir('superadmin')).toMatch(/papel global/);
    // O cadastro por convite, com o papel padrão, continua.
    expect(await inserir('user')).toBeNull();
    // E o que o Better Auth muda na conta também.
    expect(await erroDe(painel, `UPDATE "user" SET name = 'Pessoa', "twoFactorEnabled" = true WHERE id = $1`, [pessoaId])).toBeNull();
  });

  it('não apaga conta', async () => {
    expect(await erroDe(painel, `DELETE FROM "user" WHERE id = $1`, [pessoaId])).toMatch(/permission denied/);
    expect(await erroDe(painel, `DELETE FROM account WHERE "userId" = $1`, [pessoaId])).toMatch(/permission denied/);
  });

  it('não cria, não apaga nem muda convite (só a situação)', async () => {
    expect(
      await erroDe(painel, `INSERT INTO invitation (id, "organizationId", email, role, status, "expiresAt", "inviterId") VALUES ('x', $1, 'a@b.test', 'owner', 'pending', now() + interval '1 day', $2)`, [B, pessoaId]),
    ).toMatch(/permission denied/);
    expect(await erroDe(painel, `UPDATE invitation SET role = 'owner' WHERE id = $1`, [conviteId])).toMatch(/permission denied/);
    expect(await erroDe(painel, `DELETE FROM invitation WHERE id = $1`, [conviteId])).toMatch(/permission denied/);
  });

  it('só se vincula pelo convite aceito, no órgão e com o papel do convite', async () => {
    const vincular = (orgao: string, papel: string) =>
      erroDe(painel, `INSERT INTO member (id, "organizationId", "userId", role, "createdAt") VALUES ($1, $2, $3, $4, now())`, [randomUUID(), orgao, pessoaId, papel]);

    // Convite ainda pendente: nada.
    expect(await vincular(B, 'admin')).toMatch(/row-level security/);
    // O aceite (como o Better Auth faz): situação primeiro, vínculo depois.
    expect(await erroDe(painel, `UPDATE invitation SET status = 'accepted' WHERE id = $1`, [conviteId])).toBeNull();
    expect(await vincular(B, 'owner')).toMatch(/row-level security/);
    expect(await vincular(A, 'admin')).toMatch(/row-level security/);
    expect(await vincular(B, 'admin')).toBeNull();
  });

  it('não muda papel nem tira vínculo', async () => {
    expect(await erroDe(painel, `UPDATE member SET role = 'owner' WHERE "userId" = $1`, [pessoaId])).toMatch(/permission denied/);
    expect(await erroDe(painel, `DELETE FROM member WHERE "userId" = $1`, [pessoaId])).toMatch(/permission denied/);
    // Ler continua: o login vê os órgãos da pessoa.
    const { rows } = await painel.query(`SELECT "organizationId", role FROM member WHERE "userId" = $1`, [pessoaId]);
    expect(rows).toEqual([{ organizationId: B, role: 'admin' }]);
  });
});

describe('o contador de protocolo na vitrine (P8)', () => {
  it('a vitrine não escreve no contador: só pede o próximo número, que só avança', async () => {
    await vitrine.query(`SELECT set_config('app.orgao_id', $1, false)`, [B]);
    expect(await erroDe(vitrine, `UPDATE contador_de_protocolo SET ultimo = 0`)).toMatch(/permission denied/);
    expect(await erroDe(vitrine, `INSERT INTO contador_de_protocolo (orgao_id, canal, ano, ultimo) VALUES ($1, 'OUV', 2026, 0)`, [A])).toMatch(
      /permission denied/,
    );

    const proximo = async () => (await vitrine.query(`SELECT proximo_numero_de_protocolo('OUV', 2026) AS n`)).rows[0].n as number;
    const primeiro = await proximo();
    expect(await proximo()).toBe(primeiro + 1);
  });

  it('sem órgão na transação, ou com canal desconhecido, não numera', async () => {
    await vitrine.query(`SELECT set_config('app.orgao_id', '', false)`);
    expect(await erroDe(vitrine, `SELECT proximo_numero_de_protocolo('OUV', 2026)`)).toMatch(/Sem órgão/);
    await vitrine.query(`SELECT set_config('app.orgao_id', $1, false)`, [B]);
    expect(await erroDe(vitrine, `SELECT proximo_numero_de_protocolo('XYZ', 2026)`)).toMatch(/inválido/);
  });

  it('o painel nem chama a função', async () => {
    expect(await erroDe(painel, `SELECT proximo_numero_de_protocolo('OUV', 2026)`)).toMatch(/permission denied/);
  });
});
