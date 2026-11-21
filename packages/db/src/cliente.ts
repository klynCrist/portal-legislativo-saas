import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

type Variavel = 'DATABASE_URL' | 'DATABASE_URL_PLATAFORMA';

interface ClienteGuardado {
  cliente: PrismaClient;
  url: string;
  classe: typeof PrismaClient;
}

const globais = globalThis as unknown as { __portalClientes?: Partial<Record<Variavel, ClienteGuardado>> };

/**
 * Um cliente por variável, guardado no `globalThis` para sobreviver ao hot reload.
 * Em desenvolvimento, troca o cliente se o `.env` mudou de URL ou se o Prisma foi
 * regerado (classe nova, com os modelos novos); em produção, nada disso muda.
 */
function cliente(variavel: Variavel): PrismaClient {
  const url = process.env[variavel];
  if (!url) {
    throw new Error(`${variavel} não definida. Veja packages/db/.env.example.`);
  }
  globais.__portalClientes ??= {};
  const guardado = globais.__portalClientes[variavel];
  if (guardado && guardado.url === url && guardado.classe === PrismaClient) return guardado.cliente;

  void guardado?.cliente.$disconnect();
  const novo = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  globais.__portalClientes[variavel] = { cliente: novo, url, classe: PrismaClient };
  return novo;
}

/**
 * Cliente da aplicação, sujeito ao RLS: `portal_app` no painel e `portal_vitrine`
 * (só leitura) na vitrine. Tabelas com órgão aparecem vazias fora de `comOrgao`.
 */
export function obterPrisma(): PrismaClient {
  return cliente('DATABASE_URL');
}

/**
 * Cliente do Super Admin (`portal_plataforma`), que ignora o RLS.
 * Só o painel usa, e só em rotas do Super Admin. Nunca na vitrine.
 */
export function obterPrismaPlataforma(): PrismaClient {
  return cliente('DATABASE_URL_PLATAFORMA');
}
