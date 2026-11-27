/**
 * Ouvidoria na vitrine (Lei 13.460/2017): o cidadão registra a manifestação, sem
 * login, e acompanha com o protocolo e a chave de consulta. A vitrine só insere e só
 * enxerga a manifestação cuja chave apresentou: o hash vai em `app.chave_consulta`,
 * na mesma transação, e o RLS esconde o resto (migration `ouvidoria`).
 */
import { randomUUID } from 'node:crypto';
import { chaveTemFormato, fixarChave, formatarProtocolo, gerarChaveDeConsulta, hashDaChave, lerProtocolo, proximoNumero, somarDias } from './atendimento';
import { enfileirarNaVitrine } from './fila-de-avisos';
import type { TipoManifestacao } from './generated/prisma/client';
import { comOrgao } from './orgao';

export const CANAL_DA_OUVIDORIA = 'OUV';
/** Lei 13.460, art. 16: 30 dias, prorrogáveis de forma justificada uma única vez, por igual período. */
export const PRAZO_DA_OUVIDORIA_DIAS = 30;

export interface DadosDaManifestacao {
  tipo: TipoManifestacao;
  anonima: boolean;
  nome: string | null;
  email: string | null;
  telefone: string | null;
  assunto: string;
  mensagem: string;
  ip: string | null;
}

/**
 * Registra a manifestação e devolve o protocolo, a chave (em texto, que não fica no
 * banco: é a única vez que ela existe) e o prazo. `dia` é a data do recebimento no
 * fuso do órgão: dá o ano do protocolo e o começo do prazo. Na mesma transação,
 * enfileira o aviso a quem atende e, se o cidadão deu e-mail, a confirmação com a chave
 * (que sai da fila assim que o e-mail é enviado).
 */
export async function registrarManifestacao(
  orgaoId: string,
  dados: DadosDaManifestacao,
  dia: Date,
  agora = new Date(),
): Promise<{ protocolo: string; chave: string; prazo: Date }> {
  const chave = gerarChaveDeConsulta();
  const chaveHash = hashDaChave(chave);
  const ano = dia.getUTCFullYear();
  const prazo = somarDias(dia, PRAZO_DA_OUVIDORIA_DIAS);
  // Anônima: a identificação some aqui também, venha o que vier do formulário.
  const identificacao = dados.anonima
    ? { nome: null, email: null, telefone: null }
    : { nome: dados.nome, email: dados.email, telefone: dados.telefone };

  const numero = await comOrgao(orgaoId, async (tx) => {
    // Com a chave fixada, o RLS deixa a vitrine ver a linha que ela mesma insere.
    await fixarChave(tx, chaveHash);
    const numero = await proximoNumero(tx, orgaoId, CANAL_DA_OUVIDORIA, ano);
    // SQL explícito: só as colunas que a vitrine pode gravar, sem RETURNING (o `create`
    // do Prisma pede de volta colunas que ela não pode ler, como o IP). Datas em UTC,
    // como o Prisma grava.
    const id = randomUUID();
    const recebidaEm = agora.toISOString();
    await tx.$executeRaw`
      INSERT INTO manifestacao (id, orgao_id, ano, numero, tipo, anonima, nome, email, telefone,
                                assunto, mensagem, chave_hash, ip, recebida_em, prazo, atualizada_em)
      VALUES (${id}, ${orgaoId}, ${ano}, ${numero}, ${dados.tipo}::"TipoManifestacao",
              ${dados.anonima}, ${identificacao.nome}, ${identificacao.email}, ${identificacao.telefone},
              ${dados.assunto}, ${dados.mensagem}, ${chaveHash}, ${dados.ip},
              (${recebidaEm}::timestamptz AT TIME ZONE 'UTC'), ${prazo.toISOString().slice(0, 10)}::date,
              (${recebidaEm}::timestamptz AT TIME ZONE 'UTC'))`;
    await enfileirarNaVitrine(tx, orgaoId, 'NOVA_MANIFESTACAO', id, agora);
    if (identificacao.email) await enfileirarNaVitrine(tx, orgaoId, 'MANIFESTACAO_RECEBIDA', id, agora, chave);
    return numero;
  });

  return { protocolo: formatarProtocolo(ano, numero, CANAL_DA_OUVIDORIA), chave, prazo };
}

/** O que o cidadão vê na consulta: nada de IP nem de quem atende. */
const CAMPOS_DA_CONSULTA = {
  ano: true,
  numero: true,
  tipo: true,
  situacao: true,
  anonima: true,
  assunto: true,
  mensagem: true,
  recebidaEm: true,
  prazo: true,
  prorrogadaEm: true,
  justificativaProrrogacao: true,
  resposta: true,
  concluidaEm: true,
} as const;

/** Manifestação pelo protocolo e pela chave; sem os dois certos, `null` (sem dizer qual errou). */
export async function consultarManifestacao(orgaoId: string, protocolo: string, chave: string) {
  const lido = lerProtocolo(protocolo, CANAL_DA_OUVIDORIA);
  if (!lido || !chaveTemFormato(chave)) return null;
  return comOrgao(orgaoId, async (tx) => {
    await fixarChave(tx, hashDaChave(chave));
    return tx.manifestacao.findFirst({ where: { ano: lido.ano, numero: lido.numero }, select: CAMPOS_DA_CONSULTA });
  });
}

export type ManifestacaoNaConsulta = NonNullable<Awaited<ReturnType<typeof consultarManifestacao>>>;
