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

const globais = globalThis as unknown as {
  __portalClientesDoPrisma?: Partial<Record<Variavel, ClienteGuardado[]>>;
};

/**
 * Clientes guardados no `globalThis` (sobrevivem ao hot reload). O Next carrega este módulo
 * mais de uma vez no mesmo processo (páginas, rotas e Server Actions ficam em camadas
 * separadas), cada vez com a sua própria classe `PrismaClient`. Trocar de cliente quando a
 * classe mudava fechava o pool que a outra camada estava usando: com páginas, imagens e a
 * prévia ao mesmo tempo, saíam "Unable to start a transaction", "Transaction not found" e
 * "Connection terminated". Em produção, o primeiro cliente serve a todas as camadas. Em
 * desenvolvimento, cada classe ganha o seu, sem fechar os outros (o Prisma regerado traz
 * classe nova, com os modelos novos); só a troca de URL no `.env` fecha os antigos.
 */
function cliente(variavel: Variavel): PrismaClient {
  const url = process.env[variavel];
  if (!url) {
    throw new Error(`${variavel} não definida. Veja packages/db/.env.example.`);
  }
  globais.__portalClientesDoPrisma ??= {};
  const guardados = globais.__portalClientesDoPrisma[variavel] ?? [];
  const emProducao = process.env.NODE_ENV === 'production';
  const existente = guardados.find((guardado) => guardado.url === url && (emProducao || guardado.classe === PrismaClient));
  if (existente) return existente.cliente;

  for (const antigo of guardados) {
    if (antigo.url !== url) void antigo.cliente.$disconnect();
  }
  const novo = new PrismaClient({ adapter: new PrismaPgEmSequencia({ connectionString: url }) });
  globais.__portalClientesDoPrisma[variavel] = [
    ...guardados.filter((guardado) => guardado.url === url),
    { cliente: novo, url, classe: PrismaClient },
  ];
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
