/**
 * Enfileirar avisos por e-mail (Fase 5c), na mesma transação do atendimento: se a
 * gravação falhar, o aviso some junto. O envio fica em `avisos.ts` (só o painel).
 */
import { randomUUID } from 'node:crypto';
import type { TipoDeAviso } from './generated/prisma/client';
import type { TransacaoDoOrgao } from './orgao';
import { cifrarSegredo } from './segredo-dos-avisos';

/** Os tipos que a vitrine enfileira (a política `vitrine_enfileira` confere de novo). */
export type AvisoDaVitrine = Extract<
  TipoDeAviso,
  | 'MANIFESTACAO_RECEBIDA'
  | 'NOVA_MANIFESTACAO'
  | 'PEDIDO_RECEBIDO'
  | 'NOVO_PEDIDO'
  | 'RECURSO_RECEBIDO'
  | 'NOVO_RECURSO'
  | 'SOLICITACAO_RECEBIDA'
  | 'NOVA_SOLICITACAO'
>;

/** Instante como o Prisma grava (UTC, sem fuso), para o SQL explícito. */
export function instanteEmUtc(data: Date): string {
  return data.toISOString();
}

/**
 * Na vitrine, dentro da transação que gravou o registro (com a chave fixada, senão a
 * política recusa). SQL explícito, só com as colunas que ela pode gravar e sem
 * RETURNING; as datas vão em UTC porque o padrão do banco usa o fuso da sessão.
 * `segredo` é a chave de consulta, só no aviso de recebimento: vai cifrada (só o painel
 * abre), ou não vai (`segredo-dos-avisos.ts`).
 */
export async function enfileirarNaVitrine(
  tx: TransacaoDoOrgao,
  orgaoId: string,
  tipo: AvisoDaVitrine,
  referenciaId: string,
  agora: Date,
  segredo: string | null = null,
): Promise<void> {
  await tx.$executeRaw`
    INSERT INTO aviso_email (id, orgao_id, tipo, referencia_id, segredo, criado_em, proxima_tentativa_em)
    VALUES (${randomUUID()}, ${orgaoId}, ${tipo}::"TipoDeAviso", ${referenciaId}, ${segredo ? cifrarSegredo(segredo) : null},
            (${instanteEmUtc(agora)}::timestamptz AT TIME ZONE 'UTC'),
            (${instanteEmUtc(agora)}::timestamptz AT TIME ZONE 'UTC'))`;
}

/** No painel, dentro da transação do atendimento (`comOrgao`). */
export async function enfileirarAviso(
  tx: TransacaoDoOrgao,
  orgaoId: string,
  tipo: TipoDeAviso,
  referenciaId: string,
  agora = new Date(),
): Promise<void> {
  await tx.avisoEmail.create({ data: { orgaoId, tipo, referenciaId, criadoEm: agora, proximaTentativaEm: agora } });
}
