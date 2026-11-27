/**
 * e-SIC na vitrine (Lei de Acesso à Informação, Lei 12.527/2011): o cidadão faz o
 * pedido e recorre, sem login, com o protocolo e a chave de consulta. A vitrine só
 * insere e só enxerga o pedido (e o recurso) cuja chave apresentou (migration `esic`).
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
import { obterPrisma } from './cliente';
import { enfileirarNaVitrine } from './fila-de-avisos';
import type { Resultado } from './gravacao';
import { comOrgao } from './orgao';

export const CANAL_DO_ESIC = 'SIC';
/** LAI, art. 11: 20 dias corridos, prorrogáveis por mais 10 com justificativa. */
export const PRAZO_DO_ESIC_DIAS = 20;
export const PRORROGACAO_DO_ESIC_DIAS = 10;
/** LAI, art. 15: 10 dias para recorrer, e a autoridade superior decide em 5. */
export const PRAZO_PARA_RECORRER_DIAS = 10;
export const PRAZO_DO_RECURSO_DIAS = 5;

/** Instante como o Prisma grava (UTC, sem fuso), para o SQL explícito. */
function instante(data: Date) {
  return data.toISOString();
}

export interface DadosDoPedido {
  nome: string;
  email: string;
  telefone: string | null;
  pedido: string;
  ip: string | null;
}

/**
 * Registra o pedido e devolve o protocolo, a chave (em texto, que não fica no banco)
 * e o prazo. `dia` é a data do recebimento no fuso do órgão. Na mesma transação,
 * enfileira o aviso a quem atende e a confirmação ao cidadão, com a chave.
 */
export async function registrarPedido(
  orgaoId: string,
  dados: DadosDoPedido,
  dia: Date,
  agora = new Date(),
): Promise<{ protocolo: string; chave: string; prazo: Date }> {
  const chave = gerarChaveDeConsulta();
  const chaveHash = hashDaChave(chave);
  const ano = dia.getUTCFullYear();
  const prazo = somarDias(dia, PRAZO_DO_ESIC_DIAS);

  const numero = await comOrgao(orgaoId, async (tx) => {
    await fixarChave(tx, chaveHash);
    const numero = await proximoNumero(tx, orgaoId, CANAL_DO_ESIC, ano);
    // SQL explícito, só com as colunas que a vitrine pode gravar e sem RETURNING.
    const id = randomUUID();
    await tx.$executeRaw`
      INSERT INTO pedido_informacao (id, orgao_id, ano, numero, nome, email, telefone, pedido,
                                     chave_hash, ip, recebido_em, prazo, atualizado_em)
      VALUES (${id}, ${orgaoId}, ${ano}, ${numero}, ${dados.nome}, ${dados.email}, ${dados.telefone},
              ${dados.pedido}, ${chaveHash}, ${dados.ip}, (${instante(agora)}::timestamptz AT TIME ZONE 'UTC'),
              ${prazo.toISOString().slice(0, 10)}::date, (${instante(agora)}::timestamptz AT TIME ZONE 'UTC'))`;
    await enfileirarNaVitrine(tx, orgaoId, 'NOVO_PEDIDO', id, agora);
    await enfileirarNaVitrine(tx, orgaoId, 'PEDIDO_RECEBIDO', id, agora, chave);
    return numero;
  });

  return { protocolo: formatarProtocolo(ano, numero, CANAL_DO_ESIC), chave, prazo };
}

/** O que o cidadão vê: nada da identificação (ele já sabe), do IP nem de quem atende. */
const CAMPOS_DA_CONSULTA = {
  ano: true,
  numero: true,
  situacao: true,
  pedido: true,
  recebidoEm: true,
  prazo: true,
  prorrogadoEm: true,
  justificativaProrrogacao: true,
  decisao: true,
  resposta: true,
  respondidoEm: true,
  limiteDoRecurso: true,
  arquivo: { select: RESUMO_DO_ARQUIVO },
  recurso: {
    select: {
      razoes: true,
      recebidoEm: true,
      prazo: true,
      decisao: true,
      resposta: true,
      respondidoEm: true,
      arquivo: { select: RESUMO_DO_ARQUIVO },
    },
  },
} as const;

/** Pedido pelo protocolo e pela chave; sem os dois certos, `null` (sem dizer qual errou). */
export async function consultarPedido(orgaoId: string, protocolo: string, chave: string) {
  const lido = lerProtocolo(protocolo, CANAL_DO_ESIC);
  if (!lido || !chaveTemFormato(chave)) return null;
  return comOrgao(orgaoId, async (tx) => {
    await fixarChave(tx, hashDaChave(chave));
    return tx.pedidoDeInformacao.findFirst({ where: { ano: lido.ano, numero: lido.numero }, select: CAMPOS_DA_CONSULTA });
  });
}

export type PedidoNaConsulta = NonNullable<Awaited<ReturnType<typeof consultarPedido>>>;

export type ErroDoRecurso = 'nao-encontrado' | 'sem-resposta' | 'fora-do-prazo' | 'ja-recorreu';

/**
 * Recurso do cidadão à autoridade superior: com a chave, depois da resposta e até o
 * último dia do prazo (`hoje` é a data no fuso do órgão). Um por pedido. O banco
 * também barra o recurso de pedido sem resposta ou de chave que não é a dele.
 */
export async function recorrer(
  orgaoId: string,
  protocolo: string,
  chave: string,
  razoes: string,
  hoje: Date,
  agora = new Date(),
): Promise<Resultado<ErroDoRecurso>> {
  const lido = lerProtocolo(protocolo, CANAL_DO_ESIC);
  if (!lido || !chaveTemFormato(chave)) return { ok: false, erro: 'nao-encontrado' };
  try {
    return await comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoRecurso>> => {
      await fixarChave(tx, hashDaChave(chave));
      const pedido = await tx.pedidoDeInformacao.findFirst({
        where: { ano: lido.ano, numero: lido.numero },
        select: { id: true, situacao: true, limiteDoRecurso: true, recurso: { select: { prazo: true } } },
      });
      if (!pedido) return { ok: false, erro: 'nao-encontrado' };
      if (pedido.situacao !== 'RESPONDIDO') return { ok: false, erro: 'sem-resposta' };
      if (pedido.recurso) return { ok: false, erro: 'ja-recorreu' };
      if (!pedido.limiteDoRecurso || hoje > pedido.limiteDoRecurso) return { ok: false, erro: 'fora-do-prazo' };

      const prazo = somarDias(hoje, PRAZO_DO_RECURSO_DIAS);
      await tx.$executeRaw`
        INSERT INTO recurso_informacao (id, orgao_id, pedido_id, razoes, recebido_em, prazo, atualizado_em)
        VALUES (${randomUUID()}, ${orgaoId}, ${pedido.id}, ${razoes}, (${instante(agora)}::timestamptz AT TIME ZONE 'UTC'),
                ${prazo.toISOString().slice(0, 10)}::date, (${instante(agora)}::timestamptz AT TIME ZONE 'UTC'))`;
      await enfileirarNaVitrine(tx, orgaoId, 'NOVO_RECURSO', pedido.id, agora);
      await enfileirarNaVitrine(tx, orgaoId, 'RECURSO_RECEBIDO', pedido.id, agora);
      return { ok: true, id: pedido.id };
    });
  } catch (erro) {
    // Dois recursos ao mesmo tempo: o índice único de pedido_id fica com o primeiro.
    if (erro instanceof Error && /23505|unique/i.test(erro.message)) return { ok: false, erro: 'ja-recorreu' };
    throw erro;
  }
}

export interface EstatisticasDoAno {
  ano: number;
  recebidos: number;
  emAndamento: number;
  concedidos: number;
  parcialmenteConcedidos: number;
  negados: number;
  outrasRespostas: number;
  respondidosNoPrazo: number;
  /** Média em dias corridos, entre os respondidos; `null` se nenhum foi respondido. */
  diasParaResponder: number | null;
  recursos: number;
  recursosProvidos: number;
}

/**
 * Relatório estatístico (LAI, art. 30, III): contagens por ano, dos mais recentes aos
 * mais antigos. Vem da função `estatisticas_do_esic`, que só devolve números: por isso
 * fica fora de `comOrgao`. Os dias (no prazo, tempo médio) contam no `fuso` do órgão
 * (`fusoDaUf`), como o prazo.
 */
export async function estatisticasDoEsic(orgaoId: string, fuso: string): Promise<EstatisticasDoAno[]> {
  return obterPrisma().$queryRaw<EstatisticasDoAno[]>`
    SELECT ano, recebidos, em_andamento AS "emAndamento", concedidos,
           parcialmente_concedidos AS "parcialmenteConcedidos", negados, outras_respostas AS "outrasRespostas",
           respondidos_no_prazo AS "respondidosNoPrazo", dias_para_responder AS "diasParaResponder",
           recursos, recursos_providos AS "recursosProvidos"
      FROM estatisticas_do_esic(${orgaoId}, ${fuso})
     ORDER BY ano DESC`;
}
