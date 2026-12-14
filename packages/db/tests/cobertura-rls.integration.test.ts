import { afterAll, expect, it } from 'vitest';
import { obterPrisma } from '../src';

/** Tabelas com `orgao_id` que ficam sem RLS de propósito, com o motivo. */
const EXCECOES: Record<string, string> = {
  dominio: 'leitura pública para resolver host → órgão; só o Super Admin grava',
  registro_de_acesso: 'acessos às contas, globais (orgao_id é só o órgão do convite): o painel só insere; só a plataforma lê',
};

afterAll(async () => {
  await obterPrisma().$disconnect();
});

it('toda tabela com orgao_id tem RLS ligado, forçado e com política', async () => {
  const tabelas = await obterPrisma().$queryRaw<
    { tabela: string; rls: boolean; forcado: boolean; politicas: number }[]
  >`
    SELECT c.relname AS tabela,
           c.relrowsecurity AS rls,
           c.relforcerowsecurity AS forcado,
           (SELECT count(*)::int FROM pg_policies p
             WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS politicas
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind = 'r'
       AND EXISTS (SELECT 1 FROM information_schema.columns col
                    WHERE col.table_schema = 'public'
                      AND col.table_name = c.relname
                      AND col.column_name = 'orgao_id')
     ORDER BY c.relname`;

  expect(tabelas.length).toBeGreaterThan(0);

  const desprotegidas = tabelas
    .filter((t) => !(t.tabela in EXCECOES))
    .filter((t) => !t.rls || !t.forcado || t.politicas === 0)
    .map((t) => t.tabela);
  expect(desprotegidas).toEqual([]);
});

/**
 * Toda tabela sem RLS, com ou sem `orgao_id`, com o motivo. As do Better Auth (vínculos e
 * convites usam `organizationId`) ficavam fora do teste acima: tabela nova sem RLS precisa
 * entrar aqui, de propósito.
 */
const SEM_RLS: Record<string, string> = {
  _prisma_migrations: 'controle das migrations, só do dono das tabelas',
  user: 'contas são globais; o painel não apaga nem muda o papel (por coluna e gatilho)',
  session: 'sessões são globais (Better Auth)',
  account: 'senhas (hash) do Better Auth; o painel não apaga',
  verification: 'códigos temporários do Better Auth',
  twoFactor: 'segredos do 2FA, cifrados pelo Better Auth',
  organization: 'o órgão é público (vitrine); o painel só lê',
  invitation: 'o painel só lê e muda a situação; quem convida é o Super Admin',
  ...EXCECOES,
};

it('toda tabela sem RLS está na lista, com o motivo', async () => {
  const semRls = await obterPrisma().$queryRaw<{ tabela: string }[]>`
    SELECT c.relname AS tabela
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity
     ORDER BY c.relname`;
  expect(semRls.map((t) => t.tabela).sort()).toEqual(Object.keys(SEM_RLS).sort());
});

/**
 * O que o papel do painel pode nas tabelas de contas e órgãos, travado: afrouxar exige mudar
 * este teste (P3 da revisão de 2026-12-14). UPDATE por coluna aparece como "update(colunas)".
 */
const PERMISSOES_DO_PAINEL: Record<string, string[]> = {
  organization: ['select'],
  user: ['insert', 'select', 'update(banExpires,banReason,banned,email,emailVerified,image,name,twoFactorEnabled,updatedAt)'],
  account: ['insert', 'select', 'update'],
  session: ['delete', 'insert', 'select', 'update'],
  verification: ['delete', 'insert', 'select', 'update'],
  twoFactor: ['delete', 'insert', 'select', 'update'],
  member: ['insert', 'select'],
  invitation: ['select', 'update(status)'],
  dominio: ['select'],
  registro_de_acesso: ['insert'],
};

it('o papel do painel tem só o necessário nas tabelas de contas e órgãos', async () => {
  const linhas = await obterPrisma().$queryRaw<{ tabela: string; permissoes: string[] }[]>`
    SELECT t.tabela,
           array_remove(ARRAY[
             CASE WHEN has_table_privilege('portal_app', format('%I', t.tabela), 'SELECT') THEN 'select' END,
             CASE WHEN has_table_privilege('portal_app', format('%I', t.tabela), 'INSERT') THEN 'insert' END,
             CASE WHEN has_table_privilege('portal_app', format('%I', t.tabela), 'DELETE') THEN 'delete' END,
             CASE WHEN has_table_privilege('portal_app', format('%I', t.tabela), 'UPDATE') THEN 'update'
                  ELSE (SELECT 'update(' || string_agg(a.attname, ',' ORDER BY a.attname COLLATE "C") || ')'
                          FROM pg_attribute a
                         WHERE a.attrelid = format('%I', t.tabela)::regclass AND a.attnum > 0 AND NOT a.attisdropped
                           AND has_column_privilege('portal_app', a.attrelid, a.attnum, 'UPDATE'))
             END
           ], NULL) AS permissoes
      FROM unnest(${Object.keys(PERMISSOES_DO_PAINEL)}::text[]) AS t(tabela)`;
  const obtidas = Object.fromEntries(linhas.map((l) => [l.tabela, [...l.permissoes].sort()]));
  const esperadas = Object.fromEntries(Object.entries(PERMISSOES_DO_PAINEL).map(([t, p]) => [t, [...p].sort()]));
  expect(obtidas).toEqual(esperadas);
});
