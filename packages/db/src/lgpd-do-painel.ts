/**
 * Solicitações do titular no Painel do Órgão (LGPD, art. 18): caixa, prazos e resposta.
 * O painel só altera as colunas do atendimento: o que o titular escreveu não muda. Cada
 * passo vai para a auditoria, sem dados pessoais, e a resposta enfileira o aviso ao
 * titular na mesma transação (o e-mail é obrigatório na solicitação).
 */
import { arquivoDoOrgao, RESUMO_DO_ARQUIVO } from './arquivos';
import { formatarProtocolo, somarDias } from './atendimento';
import { type AutorDaAlteracao, registrarAuditoria } from './auditoria';
import { enfileirarAviso } from './fila-de-avisos';
import type { DecisaoDaSolicitacao, DireitoDoTitular, Prisma, SituacaoDaSolicitacao } from './generated/prisma/client';
import type { Resultado } from './gravacao';
import { CANAL_DA_LGPD } from './lgpd';
import { comOrgao, type TransacaoDoOrgao } from './orgao';
import { DIAS_DE_ALERTA } from './ouvidoria-do-painel';
import { DECISAO_DA_SOLICITACAO } from './rotulos';

export const SITUACOES_DA_SOLICITACAO_EM_ABERTO: SituacaoDaSolicitacao[] = ['RECEBIDA', 'EM_ANALISE'];
export const SOLICITACOES_POR_PAGINA = 20;

export type SituacaoDaSolicitacaoNaCaixa = 'abertas' | 'respondidas' | 'todas';
export type PrazoDaSolicitacaoNaCaixa = 'vencidas' | 'vencendo';

export interface FiltrosDaLgpd {
  situacao: SituacaoDaSolicitacaoNaCaixa;
  direito?: DireitoDoTitular | null;
  /** Só faz sentido nas em aberto. */
  prazo?: PrazoDaSolicitacaoNaCaixa | null;
  /** Protocolo (ou só o número) ou nome de quem pediu. */
  busca?: string | null;
}

function ondeEstaNaSituacao(situacao: SituacaoDaSolicitacaoNaCaixa): Prisma.SolicitacaoDoTitularWhereInput {
  switch (situacao) {
    case 'abertas':
      return { situacao: { in: SITUACOES_DA_SOLICITACAO_EM_ABERTO } };
    case 'respondidas':
      return { situacao: 'RESPONDIDA' };
    case 'todas':
      return {};
  }
}

function ondeEstaNoPrazo(prazo: PrazoDaSolicitacaoNaCaixa, hoje: Date): Prisma.SolicitacaoDoTitularWhereInput {
  return prazo === 'vencidas'
    ? { situacao: { in: SITUACOES_DA_SOLICITACAO_EM_ABERTO }, prazo: { lt: hoje } }
    : { situacao: { in: SITUACOES_DA_SOLICITACAO_EM_ABERTO }, prazo: { gte: hoje, lte: somarDias(hoje, DIAS_DE_ALERTA) } };
}

/** "LGPD-2026-000042", "2026-42" ou só "42" acham pelo protocolo; o resto busca no nome. */
function ondeEstaNaBusca(busca: string): Prisma.SolicitacaoDoTitularWhereInput {
  const protocolo = /^(?:LGPD-?)?(\d{4})-(\d{1,6})$/i.exec(busca.replace(/\s+/g, ''));
  if (protocolo) return { ano: Number(protocolo[1]), numero: Number(protocolo[2]) };
  if (/^\d{1,6}$/.test(busca)) return { numero: Number(busca) };
  return { nome: { contains: busca, mode: 'insensitive' } };
}

/**
 * Solicitações do órgão. Em aberto, as de prazo mais curto primeiro; nas outras, as
 * mais recentes. `hoje` é a data no fuso do órgão.
 */
export async function listarSolicitacoes(
  orgaoId: string,
  filtros: FiltrosDaLgpd,
  hoje: Date,
  pagina = 1,
  porPagina = SOLICITACOES_POR_PAGINA,
) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  const condicoes: Prisma.SolicitacaoDoTitularWhereInput[] = [ondeEstaNaSituacao(filtros.situacao)];
  if (filtros.direito) condicoes.push({ direito: filtros.direito });
  if (filtros.prazo) condicoes.push(ondeEstaNoPrazo(filtros.prazo, hoje));
  if (filtros.busca) condicoes.push(ondeEstaNaBusca(filtros.busca));
  const where: Prisma.SolicitacaoDoTitularWhereInput = { AND: condicoes };
  const orderBy: Prisma.SolicitacaoDoTitularOrderByWithRelationInput[] =
    filtros.situacao === 'abertas' ? [{ prazo: 'asc' }, { recebidaEm: 'asc' }] : [{ recebidaEm: 'desc' }];

  return comOrgao(orgaoId, async (tx) => {
    const total = await tx.solicitacaoDoTitular.count({ where });
    const itens = await tx.solicitacaoDoTitular.findMany({
      where,
      orderBy: [...orderBy, { id: 'asc' }],
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: {
        id: true,
        ano: true,
        numero: true,
        situacao: true,
        direito: true,
        nome: true,
        recebidaEm: true,
        prazo: true,
        decisao: true,
        responsavelNome: true,
      },
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}

/** Tudo o que o atendimento precisa (a chave não: só o titular tem). */
export async function obterSolicitacao(orgaoId: string, id: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.solicitacaoDoTitular.findFirst({
      where: { id },
      select: {
        id: true,
        ano: true,
        numero: true,
        situacao: true,
        direito: true,
        nome: true,
        email: true,
        telefone: true,
        descricao: true,
        recebidaEm: true,
        prazo: true,
        responsavelNome: true,
        decisao: true,
        resposta: true,
        respondidaEm: true,
        arquivo: { select: { id: true, ...RESUMO_DO_ARQUIVO } },
      },
    }),
  );
}

/** Para a página inicial do painel. */
export async function resumoDaLgpd(orgaoId: string, hoje: Date): Promise<{ abertas: number; vencendo: number; vencidas: number }> {
  return comOrgao(orgaoId, async (tx) => ({
    abertas: await tx.solicitacaoDoTitular.count({ where: ondeEstaNaSituacao('abertas') }),
    vencendo: await tx.solicitacaoDoTitular.count({ where: ondeEstaNoPrazo('vencendo', hoje) }),
    vencidas: await tx.solicitacaoDoTitular.count({ where: ondeEstaNoPrazo('vencidas', hoje) }),
  }));
}

// --- Atendimento ----------------------------------------------------------------

export type ErroDaSolicitacao = 'nao-encontrada' | 'ja-respondida' | 'ja-em-analise' | 'arquivo-inexistente';

export interface RespostaDaSolicitacao {
  decisao: DecisaoDaSolicitacao;
  resposta: string;
  /** PDF anexado (do mesmo órgão), ou nenhum. */
  arquivoId: string | null;
}

async function protocoloDe(tx: TransacaoDoOrgao, id: string) {
  const solicitacao = await tx.solicitacaoDoTitular.findFirst({ where: { id }, select: { ano: true, numero: true, situacao: true } });
  return solicitacao ? { ...solicitacao, protocolo: formatarProtocolo(solicitacao.ano, solicitacao.numero, CANAL_DA_LGPD) } : null;
}

/** Quem começa a análise passa a ser o responsável. */
export async function iniciarAnaliseDaSolicitacao(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
): Promise<Resultado<ErroDaSolicitacao>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDaSolicitacao>> => {
    const atual = await protocoloDe(tx, id);
    if (!atual) return { ok: false, erro: 'nao-encontrada' };
    if (atual.situacao !== 'RECEBIDA') return { ok: false, erro: atual.situacao === 'EM_ANALISE' ? 'ja-em-analise' : 'ja-respondida' };
    const { count } = await tx.solicitacaoDoTitular.updateMany({
      where: { id, situacao: 'RECEBIDA' },
      data: { situacao: 'EM_ANALISE', responsavelId: autor.usuarioId, responsavelNome: autor.nome },
    });
    if (count === 0) return { ok: false, erro: 'ja-em-analise' };
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'solicitacao_titular.em_analise',
      entidade: 'solicitacao_titular',
      entidadeId: id,
      resumo: `Iniciou a análise da solicitação ${atual.protocolo}`,
      antes: { situacao: atual.situacao },
      depois: { situacao: 'EM_ANALISE' },
    });
    return { ok: true, id };
  });
}

/** Responde e encerra a solicitação. A mudança só vale se ela ainda estiver em aberto. */
export async function responderSolicitacao(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  dados: RespostaDaSolicitacao,
): Promise<Resultado<ErroDaSolicitacao>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDaSolicitacao>> => {
    const atual = await protocoloDe(tx, id);
    if (!atual) return { ok: false, erro: 'nao-encontrada' };
    if (!SITUACOES_DA_SOLICITACAO_EM_ABERTO.includes(atual.situacao)) return { ok: false, erro: 'ja-respondida' };
    if (dados.arquivoId && !(await arquivoDoOrgao(tx, dados.arquivoId, 'pdf'))) return { ok: false, erro: 'arquivo-inexistente' };
    const { count } = await tx.solicitacaoDoTitular.updateMany({
      where: { id, situacao: { in: SITUACOES_DA_SOLICITACAO_EM_ABERTO } },
      data: {
        situacao: 'RESPONDIDA',
        decisao: dados.decisao,
        resposta: dados.resposta,
        arquivoId: dados.arquivoId,
        respondidaEm: new Date(),
        responsavelId: autor.usuarioId,
        responsavelNome: autor.nome,
      },
    });
    if (count === 0) return { ok: false, erro: 'ja-respondida' };
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'solicitacao_titular.respondida',
      entidade: 'solicitacao_titular',
      entidadeId: id,
      resumo: `Respondeu a solicitação ${atual.protocolo} (${DECISAO_DA_SOLICITACAO[dados.decisao].rotulo.toLowerCase()})`,
      antes: { situacao: atual.situacao },
      depois: { situacao: 'RESPONDIDA', decisao: dados.decisao, comPdf: Boolean(dados.arquivoId) },
    });
    await enfileirarAviso(tx, orgaoId, 'SOLICITACAO_RESPONDIDA', id);
    return { ok: true, id };
  });
}
