import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

type Variavel = 'DATABASE_URL' | 'DATABASE_URL_PLATAFORMA';
type TransacaoDoAdaptador = Awaited<ReturnType<Awaited<ReturnType<PrismaPg['connect']>>['startTransaction']>>;

/**
 * O adaptador do pg com as consultas de cada transação em sequência: cada uma só vai ao
 * banco quando a anterior termina. A transação (`comOrgao`) é uma conexão só, e o Prisma
 * busca as relações de um `include` (ou de um `select` aninhado) em paralelo, uma consulta
 * por relação; o pg 8 enfileira e avisa ("Calling client.query() when the client is
 * already executing a query"), o pg 9 deixa de aceitar. Fora de transação não precisa:
 * cada consulta pega uma conexão do pool.
 */
class PrismaPgEmSequencia extends PrismaPg {
  override async connect() {
    const adaptador = await super.connect();
    const iniciar = adaptador.startTransaction.bind(adaptador);
    adaptador.startTransaction = async (nivel) => emSequencia(await iniciar(nivel));
    return adaptador;
  }
}

function emSequencia(transacao: TransacaoDoAdaptador): TransacaoDoAdaptador {
  let anterior: Promise<unknown> = Promise.resolve();
  const naVez = <T>(consulta: () => Promise<T>): Promise<T> => {
    const resultado = anterior.then(consulta);
    anterior = resultado.catch(() => undefined);
    return resultado;
  };
  const queryRaw = transacao.queryRaw.bind(transacao);
  const executeRaw = transacao.executeRaw.bind(transacao);
  transacao.queryRaw = (consulta) => naVez(() => queryRaw(consulta));
  transacao.executeRaw = (consulta) => naVez(() => executeRaw(consulta));
  return transacao;
}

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
  const novo = new PrismaClient({ adapter: new PrismaPgEmSequencia({ connectionString: url }) });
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
