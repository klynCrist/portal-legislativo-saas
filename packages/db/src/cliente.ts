import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

type Variavel = 'DATABASE_URL' | 'DATABASE_URL_PLATAFORMA';

function criarCliente(variavel: Variavel): PrismaClient {
  const connectionString = process.env[variavel];
  if (!connectionString) {
    throw new Error(`${variavel} não definida. Veja packages/db/.env.example.`);
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

const globais = globalThis as unknown as {
  __portalPrisma?: PrismaClient;
  __portalPrismaPlataforma?: PrismaClient;
};

/**
 * Cliente do papel da aplicação (`portal_app`), sujeito ao RLS. Tabelas com órgão
 * aparecem vazias para ele fora de `comOrgao`.
 */
export function obterPrisma(): PrismaClient {
  globais.__portalPrisma ??= criarCliente('DATABASE_URL');
  return globais.__portalPrisma;
}

/**
 * Cliente do Super Admin (`portal_plataforma`), que ignora o RLS.
 * Só o painel usa, e só em rotas do Super Admin. Nunca na vitrine.
 */
export function obterPrismaPlataforma(): PrismaClient {
  globais.__portalPrismaPlataforma ??= criarCliente('DATABASE_URL_PLATAFORMA');
  return globais.__portalPrismaPlataforma;
}
