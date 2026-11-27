/**
 * e-SIC no Painel do Órgão: caixa de pedidos, prazos, resposta e decisão do recurso.
 * O painel só altera as colunas do atendimento: o pedido e as razões do recurso, como
 * o cidadão escreveu, não mudam. Cada passo vai para a auditoria, sem dados pessoais.
 * Prorrogação, resposta e decisão do recurso enfileiram o aviso ao cidadão na mesma
 * transação (o e-mail é obrigatório no pedido).
 */
import { arquivoDoOrgao, RESUMO_DO_ARQUIVO } from './arquivos';
import { formatarProtocolo, somarDias } from './atendimento';
import { type AutorDaAlteracao, registrarAuditoria } from './auditoria';
import { CANAL_DO_ESIC, PRAZO_PARA_RECORRER_DIAS, PRORROGACAO_DO_ESIC_DIAS } from './esic';
import { enfileirarAviso } from './fila-de-avisos';
import type { DecisaoDoPedido, DecisaoDoRecurso, Prisma, SituacaoDoPedido } from './generated/prisma/client';
import type { Resultado } from './gravacao';
import { DIAS_DE_ALERTA } from './ouvidoria-do-painel';
import { comOrgao, type TransacaoDoOrgao } from './orgao';
import { DECISAO_DO_PEDIDO, DECISAO_DO_RECURSO } from './rotulos';

export const SITUACOES_DO_PEDIDO_EM_ABERTO: SituacaoDoPedido[] = ['RECEBIDO', 'EM_ANALISE'];
export const PEDIDOS_POR_PAGINA = 20;

export type SituacaoDoPedidoNaCaixa = 'abertos' | 'em-recurso' | 'respondidos' | 'todos';
export type PrazoDoPedidoNaCaixa = 'vencidos' | 'vencendo';

export interface FiltrosDoEsic {
  situacao: SituacaoDoPedidoNaCaixa;
  /** Vale para os pedidos em aberto e para os recursos ainda sem decisão. */
  prazo?: PrazoDoPedidoNaCaixa | null;
  /** Protocolo (ou só o número), trecho do pedido ou nome de quem pediu. */
  busca?: string | null;
}

const RECURSO_PENDENTE: Prisma.PedidoDeInformacaoWhereInput = { recurso: { is: { respondidoEm: null } } };

function ondeEstaNaSituacao(situacao: SituacaoDoPedidoNaCaixa): Prisma.PedidoDeInformacaoWhereInput {
  switch (situacao) {
    case 'abertos':
      return { situacao: { in: SITUACOES_DO_PEDIDO_EM_ABERTO } };
    case 'em-recurso':
      return RECURSO_PENDENTE;
    case 'respondidos':
      return { situacao: 'RESPONDIDO', NOT: RECURSO_PENDENTE };
    case 'todos':
      return {};
  }
}

function ondeEstaNoPrazo(prazo: PrazoDoPedidoNaCaixa, hoje: Date): Prisma.PedidoDeInformacaoWhereInput {
  const limite = prazo === 'vencidos' ? { lt: hoje } : { gte: hoje, lte: somarDias(hoje, DIAS_DE_ALERTA) };
  return {
    OR: [
      { situacao: { in: SITUACOES_DO_PEDIDO_EM_ABERTO }, prazo: limite },
      { recurso: { is: { respondidoEm: null, prazo: limite } } },
    ],
  };
}

/** "SIC-2026-000042", "2026-42" ou só "42" acham pelo protocolo; o resto busca no pedido e no nome. */
function ondeEstaNaBusca(busca: string): Prisma.PedidoDeInformacaoWhereInput {
  const protocolo = /^(?:SIC-?)?(\d{4})-(\d{1,6})$/i.exec(busca.replace(/\s+/g, ''));
  if (protocolo) return { ano: Number(protocolo[1]), numero: Number(protocolo[2]) };
  if (/^\d{1,6}$/.test(busca)) return { numero: Number(busca) };
  return {
    OR: [{ pedido: { contains: busca, mode: 'insensitive' } }, { nome: { contains: busca, mode: 'insensitive' } }],
  };
}

/**
 * Pedidos do órgão. Em aberto, os de prazo mais curto primeiro; em recurso, pelo prazo
 * do recurso; nas outras, os mais recentes. `hoje` é a data no fuso do órgão.
 */
export async function listarPedidos(orgaoId: string, filtros: FiltrosDoEsic, hoje: Date, pagina = 1, porPagina = PEDIDOS_POR_PAGINA) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  const condicoes: Prisma.PedidoDeInformacaoWhereInput[] = [ondeEstaNaSituacao(filtros.situacao)];
  if (filtros.prazo) condicoes.push(ondeEstaNoPrazo(filtros.prazo, hoje));
  if (filtros.busca) condicoes.push(ondeEstaNaBusca(filtros.busca));
  const where: Prisma.PedidoDeInformacaoWhereInput = { AND: condicoes };
  const orderBy: Prisma.PedidoDeInformacaoOrderByWithRelationInput[] =
    filtros.situacao === 'abertos'
      ? [{ prazo: 'asc' }, { recebidoEm: 'asc' }]
      : filtros.situacao === 'em-recurso'
        ? [{ recurso: { prazo: 'asc' } }, { recebidoEm: 'asc' }]
        : [{ recebidoEm: 'desc' }];

  return comOrgao(orgaoId, async (tx) => {
    const total = await tx.pedidoDeInformacao.count({ where });
    const itens = await tx.pedidoDeInformacao.findMany({
      where,
      orderBy: [...orderBy, { id: 'asc' }],
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: {
        id: true,
        ano: true,
        numero: true,
        situacao: true,
        nome: true,
        pedido: true,
        recebidoEm: true,
        prazo: true,
        prorrogadoEm: true,
        decisao: true,
        responsavelNome: true,
        recurso: { select: { prazo: true, respondidoEm: true, decisao: true } },
      },
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}

/** Tudo o que o atendimento precisa (a chave não: só o cidadão tem). */
export async function obterPedido(orgaoId: string, id: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.pedidoDeInformacao.findFirst({
      where: { id },
      select: {
        id: true,
        ano: true,
        numero: true,
        situacao: true,
        nome: true,
        email: true,
        telefone: true,
        pedido: true,
        recebidoEm: true,
        prazo: true,
        prorrogadoEm: true,
        justificativaProrrogacao: true,
        responsavelNome: true,
        decisao: true,
        resposta: true,
        respondidoEm: true,
        limiteDoRecurso: true,
        arquivo: { select: { id: true, ...RESUMO_DO_ARQUIVO } },
        recurso: {
          select: {
            razoes: true,
            recebidoEm: true,
            prazo: true,
            decisao: true,
            resposta: true,
            respondidoEm: true,
            responsavelNome: true,
            arquivo: { select: { id: true, ...RESUMO_DO_ARQUIVO } },
          },
        },
      },
    }),
  );
}

/** Para a página inicial do painel: pedidos em aberto, recursos sem decisão e o que já venceu. */
export async function resumoDoEsic(orgaoId: string, hoje: Date): Promise<{ abertos: number; recursos: number; vencidos: number }> {
  return comOrgao(orgaoId, async (tx) => ({
    abertos: await tx.pedidoDeInformacao.count({ where: ondeEstaNaSituacao('abertos') }),
    recursos: await tx.pedidoDeInformacao.count({ where: RECURSO_PENDENTE }),
    vencidos: await tx.pedidoDeInformacao.count({ where: ondeEstaNoPrazo('vencidos', hoje) }),
  }));
}

// --- Atendimento ----------------------------------------------------------------

export type ErroDoPedido =
  | 'nao-encontrado'
  | 'ja-respondido'
  | 'ja-em-analise'
  | 'ja-prorrogado'
  | 'arquivo-inexistente'
  | 'sem-recurso'
  | 'recurso-ja-decidido';

export interface RespostaDoPedido {
  decisao: DecisaoDoPedido;
  resposta: string;
  /** PDF anexado (do mesmo órgão), ou nenhum. */
  arquivoId: string | null;
}

export interface DecisaoDoRecursoNoPainel {
  decisao: DecisaoDoRecurso;
  resposta: string;
  arquivoId: string | null;
}

const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

async function protocoloDe(tx: TransacaoDoOrgao, id: string) {
  const pedido = await tx.pedidoDeInformacao.findFirst({
    where: { id },
    select: { ano: true, numero: true, situacao: true, prazo: true, prorrogadoEm: true, recurso: { select: { respondidoEm: true } } },
  });
  return pedido ? { ...pedido, protocolo: formatarProtocolo(pedido.ano, pedido.numero, CANAL_DO_ESIC) } : null;
}

/** Quem começa a análise passa a ser o responsável. */
export async function iniciarAnaliseDoPedido(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<Resultado<ErroDoPedido>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoPedido>> => {
    const atual = await protocoloDe(tx, id);
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    if (atual.situacao !== 'RECEBIDO') return { ok: false, erro: atual.situacao === 'EM_ANALISE' ? 'ja-em-analise' : 'ja-respondido' };
    const { count } = await tx.pedidoDeInformacao.updateMany({
      where: { id, situacao: 'RECEBIDO' },
      data: { situacao: 'EM_ANALISE', responsavelId: autor.usuarioId, responsavelNome: autor.nome },
    });
    if (count === 0) return { ok: false, erro: 'ja-em-analise' };
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'pedido_informacao.em_analise',
      entidade: 'pedido_informacao',
      entidadeId: id,
      resumo: `Iniciou a análise do pedido ${atual.protocolo}`,
      antes: { situacao: atual.situacao },
      depois: { situacao: 'EM_ANALISE' },
    });
    return { ok: true, id };
  });
}

/** Uma vez só, por mais 10 dias, com a justificativa que o cidadão lê na consulta (art. 11, § 2º). */
export async function prorrogarPedido(orgaoId: string, autor: AutorDaAlteracao, id: string, justificativa: string): Promise<Resultado<ErroDoPedido>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoPedido>> => {
    const atual = await protocoloDe(tx, id);
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    if (!SITUACOES_DO_PEDIDO_EM_ABERTO.includes(atual.situacao)) return { ok: false, erro: 'ja-respondido' };
    if (atual.prorrogadoEm) return { ok: false, erro: 'ja-prorrogado' };
    const prazo = somarDias(atual.prazo, PRORROGACAO_DO_ESIC_DIAS);
    const { count } = await tx.pedidoDeInformacao.updateMany({
      where: { id, situacao: { in: SITUACOES_DO_PEDIDO_EM_ABERTO }, prorrogadoEm: null },
      data: { prazo, prorrogadoEm: new Date(), justificativaProrrogacao: justificativa },
    });
    if (count === 0) return { ok: false, erro: 'ja-prorrogado' };
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'pedido_informacao.prorrogado',
      entidade: 'pedido_informacao',
      entidadeId: id,
      resumo: `Prorrogou o prazo do pedido ${atual.protocolo} para ${DATA.format(prazo)}`,
      antes: { prazo: atual.prazo.toISOString().slice(0, 10) },
      depois: { prazo: prazo.toISOString().slice(0, 10), justificativa },
    });
    await enfileirarAviso(tx, orgaoId, 'PEDIDO_PRORROGADO', id);
    return { ok: true, id };
  });
}

/**
 * Responde e encerra o pedido. Abre o prazo do recurso: 10 dias a partir de `hoje`
 * (a data no fuso do órgão). A mudança só vale se o pedido ainda estiver em aberto.
 */
export async function responderPedido(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  dados: RespostaDoPedido,
  hoje: Date,
): Promise<Resultado<ErroDoPedido>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoPedido>> => {
    const atual = await protocoloDe(tx, id);
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    if (!SITUACOES_DO_PEDIDO_EM_ABERTO.includes(atual.situacao)) return { ok: false, erro: 'ja-respondido' };
    if (dados.arquivoId && !(await arquivoDoOrgao(tx, dados.arquivoId, 'pdf'))) return { ok: false, erro: 'arquivo-inexistente' };
    const { count } = await tx.pedidoDeInformacao.updateMany({
      where: { id, situacao: { in: SITUACOES_DO_PEDIDO_EM_ABERTO } },
      data: {
        situacao: 'RESPONDIDO',
        decisao: dados.decisao,
        resposta: dados.resposta,
        arquivoId: dados.arquivoId,
        respondidoEm: new Date(),
        limiteDoRecurso: somarDias(hoje, PRAZO_PARA_RECORRER_DIAS),
        responsavelId: autor.usuarioId,
        responsavelNome: autor.nome,
      },
    });
    if (count === 0) return { ok: false, erro: 'ja-respondido' };
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'pedido_informacao.respondido',
      entidade: 'pedido_informacao',
      entidadeId: id,
      resumo: `Respondeu o pedido ${atual.protocolo} (${DECISAO_DO_PEDIDO[dados.decisao].rotulo.toLowerCase()})`,
      antes: { situacao: atual.situacao },
      depois: { situacao: 'RESPONDIDO', decisao: dados.decisao, comPdf: Boolean(dados.arquivoId) },
    });
    await enfileirarAviso(tx, orgaoId, 'PEDIDO_RESPONDIDO', id);
    return { ok: true, id };
  });
}

/** Decisão do recurso pela autoridade superior. Vale uma vez, e só com recurso sem decisão. */
export async function decidirRecurso(
  orgaoId: string,
  autor: AutorDaAlteracao,
  pedidoId: string,
  dados: DecisaoDoRecursoNoPainel,
): Promise<Resultado<ErroDoPedido>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoPedido>> => {
    const atual = await protocoloDe(tx, pedidoId);
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    if (!atual.recurso) return { ok: false, erro: 'sem-recurso' };
    if (atual.recurso.respondidoEm) return { ok: false, erro: 'recurso-ja-decidido' };
    if (dados.arquivoId && !(await arquivoDoOrgao(tx, dados.arquivoId, 'pdf'))) return { ok: false, erro: 'arquivo-inexistente' };
    const { count } = await tx.recursoDeInformacao.updateMany({
      where: { pedidoId, respondidoEm: null },
      data: {
        decisao: dados.decisao,
        resposta: dados.resposta,
        arquivoId: dados.arquivoId,
        respondidoEm: new Date(),
        responsavelId: autor.usuarioId,
        responsavelNome: autor.nome,
      },
    });
    if (count === 0) return { ok: false, erro: 'recurso-ja-decidido' };
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'recurso_informacao.decidido',
      entidade: 'recurso_informacao',
      entidadeId: pedidoId,
      resumo: `Decidiu o recurso do pedido ${atual.protocolo} (${DECISAO_DO_RECURSO[dados.decisao].rotulo.toLowerCase()})`,
      depois: { decisao: dados.decisao, comPdf: Boolean(dados.arquivoId) },
    });
    await enfileirarAviso(tx, orgaoId, 'RECURSO_DECIDIDO', pedidoId);
    return { ok: true, id: pedidoId };
  });
}
