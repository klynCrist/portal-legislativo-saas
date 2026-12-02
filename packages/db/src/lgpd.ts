/**
 * Solicitações do titular na vitrine (LGPD, Lei 13.709/2018, art. 18): o cidadão pede
 * sobre os próprios dados, sem login, e acompanha com o protocolo e a chave de
 * consulta. A vitrine só insere e só enxerga a solicitação cuja chave apresentou
 * (migration `lgpd`).
 */
import { randomUUID } from 'node:crypto';
import { RESUMO_DO_ARQUIVO } from './arquivos';
import {
  chaveTemFormato,
  fixarChave,
  formatarProtocolo,
  gerarChaveDeConsulta,
  hashDaChave,
  lerProtocolo,
  proximoNumero,
  somarDias,
} from './atendimento';
import { enfileirarNaVitrine, instanteEmUtc } from './fila-de-avisos';
import type { DireitoDoTitular } from './generated/prisma/client';
import { comOrgao } from './orgao';

export const CANAL_DA_LGPD = 'LGPD';
/**
 * Art. 19, II: declaração completa em até 15 dias. A lei não prevê prorrogação, e o
 * art. 18, § 5º, deixa os demais prazos para regulamento: o portal usa 15 dias para todos.
 */
export const PRAZO_DA_LGPD_DIAS = 15;

export interface DadosDaSolicitacao {
  direito: DireitoDoTitular;
  nome: string;
  email: string;
  telefone: string | null;
  descricao: string;
  ip: string | null;
}

/**
 * Registra a solicitação e devolve o protocolo, a chave (em texto, que não fica no
 * banco) e o prazo. `dia` é a data do recebimento no fuso do órgão. Na mesma transação,
 * enfileira o aviso a quem atende e a confirmação ao cidadão, com a chave.
 */
export async function registrarSolicitacao(
  orgaoId: string,
  dados: DadosDaSolicitacao,
  dia: Date,
  agora = new Date(),
): Promise<{ protocolo: string; chave: string; prazo: Date }> {
  const chave = gerarChaveDeConsulta();
  const chaveHash = hashDaChave(chave);
  const ano = dia.getUTCFullYear();
  const prazo = somarDias(dia, PRAZO_DA_LGPD_DIAS);

  const numero = await comOrgao(orgaoId, async (tx) => {
    await fixarChave(tx, chaveHash);
    const numero = await proximoNumero(tx, orgaoId, CANAL_DA_LGPD, ano);
    // SQL explícito, só com as colunas que a vitrine pode gravar e sem RETURNING.
    const id = randomUUID();
    await tx.$executeRaw`
      INSERT INTO solicitacao_titular (id, orgao_id, ano, numero, direito, nome, email, telefone, descricao,
                                       chave_hash, ip, recebida_em, prazo, atualizada_em)
      VALUES (${id}, ${orgaoId}, ${ano}, ${numero}, ${dados.direito}::"DireitoDoTitular", ${dados.nome}, ${dados.email},
              ${dados.telefone}, ${dados.descricao}, ${chaveHash}, ${dados.ip},
              (${instanteEmUtc(agora)}::timestamptz AT TIME ZONE 'UTC'), ${prazo.toISOString().slice(0, 10)}::date,
              (${instanteEmUtc(agora)}::timestamptz AT TIME ZONE 'UTC'))`;
    await enfileirarNaVitrine(tx, orgaoId, 'NOVA_SOLICITACAO', id, agora);
    await enfileirarNaVitrine(tx, orgaoId, 'SOLICITACAO_RECEBIDA', id, agora, chave);
    return numero;
  });

  return { protocolo: formatarProtocolo(ano, numero, CANAL_DA_LGPD), chave, prazo };
}

/** O que o cidadão vê: nada da identificação (ele já sabe), do IP nem de quem atende. */
const CAMPOS_DA_CONSULTA = {
  ano: true,
  numero: true,
  situacao: true,
  direito: true,
  descricao: true,
  recebidaEm: true,
  prazo: true,
  decisao: true,
  resposta: true,
  respondidaEm: true,
  arquivo: { select: RESUMO_DO_ARQUIVO },
} as const;

/** Solicitação pelo protocolo e pela chave; sem os dois certos, `null` (sem dizer qual errou). */
export async function consultarSolicitacao(orgaoId: string, protocolo: string, chave: string) {
  const lido = lerProtocolo(protocolo, CANAL_DA_LGPD);
  if (!lido || !chaveTemFormato(chave)) return null;
  return comOrgao(orgaoId, async (tx) => {
    await fixarChave(tx, hashDaChave(chave));
    return tx.solicitacaoDoTitular.findFirst({ where: { ano: lido.ano, numero: lido.numero }, select: CAMPOS_DA_CONSULTA });
  });
}

export type SolicitacaoNaConsulta = NonNullable<Awaited<ReturnType<typeof consultarSolicitacao>>>;
