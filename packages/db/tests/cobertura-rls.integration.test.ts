import { afterAll, expect, it } from 'vitest';
import { obterPrisma } from '../src';

/** Tabelas com `orgao_id` que ficam sem RLS de propósito, com o motivo. */
const EXCECOES: Record<string, string> = {
  dominio: 'leitura pública para resolver host → órgão; só o Super Admin grava',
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
