import { obterPrisma } from './cliente';
import type { Prisma } from './generated/prisma/client';

export type TransacaoDoOrgao = Prisma.TransactionClient;

/** Espera por uma conexão livre do pool e duração da transação inteira (os padrões do Prisma, explícitos). */
export const ESPERA_PELA_CONEXAO_MS = 2_000;
export const TEMPO_DA_TRANSACAO_MS = 5_000;
/**
 * Cada consulta dentro da transação, um pouco abaixo do tempo dela. Quando o Prisma desiste
 * da transação (P2028), a consulta continua rodando no banco, presa a uma conexão do pool:
 * com buscas pesadas em fila, as páginas de todos os órgãos esperavam por ela. O banco
 * cancela a consulta neste prazo e a conexão volta ao pool.
 */
export const TEMPO_DA_CONSULTA_MS = 4_000;

/**
 * Executa `fn` numa transação presa a um órgão. O RLS do Postgres só deixa a
 * transação ler e gravar linhas desse órgão; o `set_config` é local à transação,
 * então o órgão (e o teto de tempo) não "vaza" para a próxima requisição que usar
 * a mesma conexão.
 */
export async function comOrgao<T>(
  orgaoId: string,
  fn: (tx: TransacaoDoOrgao) => Promise<T>,
): Promise<T> {
  if (!orgaoId) throw new Error('comOrgao: orgaoId vazio.');

  return obterPrisma().$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.orgao_id', ${orgaoId}, true),
                                  set_config('statement_timeout', ${String(TEMPO_DA_CONSULTA_MS)}, true)`;
      return fn(tx);
    },
    { maxWait: ESPERA_PELA_CONEXAO_MS, timeout: TEMPO_DA_TRANSACAO_MS },
  );
}
