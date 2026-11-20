import { obterPrisma } from './cliente';
import type { Prisma } from './generated/prisma/client';

export type TransacaoDoOrgao = Prisma.TransactionClient;

/**
 * Executa `fn` numa transação presa a um órgão. O RLS do Postgres só deixa a
 * transação ler e gravar linhas desse órgão; o `set_config` é local à transação,
 * então o órgão não "vaza" para a próxima requisição que usar a mesma conexão.
 */
export async function comOrgao<T>(
  orgaoId: string,
  fn: (tx: TransacaoDoOrgao) => Promise<T>,
): Promise<T> {
  if (!orgaoId) throw new Error('comOrgao: orgaoId vazio.');

  return obterPrisma().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.orgao_id', ${orgaoId}, true)`;
    return fn(tx);
  });
}
