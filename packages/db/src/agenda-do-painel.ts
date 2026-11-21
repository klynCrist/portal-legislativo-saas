/**
 * Agenda no Painel do Órgão: sessões, audiências, reuniões de comissão... Toda
 * gravação roda em `comOrgao` (o RLS só deixa mexer no próprio órgão) e registra a
 * auditoria na mesma transação.
 */
import { type AutorDaAlteracao, diferencas, paraJson, registrarAuditoria } from './auditoria';
import type { Prisma } from './generated/prisma/client';
import { mudancaDePublicacao, type Resultado, type SituacaoDePublicacao } from './gravacao';
import { comOrgao } from './orgao';

export interface DadosDoEvento {
  titulo: string;
  /** Rótulo livre (ex.: "Sessão Ordinária", "Audiência Pública"). */
  tipo: string | null;
  descricao: string | null;
  inicio: Date;
  /** Término, ou o último dia de um evento de vários dias. */
  fim: Date | null;
  local: string | null;
  /** Transmissão ao vivo ou gravação (https). */
  linkTransmissao: string | null;
  publicado: boolean;
}

export type ErroDoEvento = 'nao-encontrado';

const CAMPOS_DO_EVENTO = {
  titulo: true,
  tipo: true,
  descricao: true,
  inicio: true,
  fim: true,
  local: true,
  linkTransmissao: true,
  publicado: true,
} as const;

export async function criarEvento(orgaoId: string, autor: AutorDaAlteracao, dados: DadosDoEvento): Promise<Resultado<ErroDoEvento>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoEvento>> => {
    const { id } = await tx.evento.create({ data: { orgaoId, ...dados }, select: { id: true } });
    const { acao, verbo } = mudancaDePublicacao(null, dados.publicado);
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: `evento.${acao}`,
      entidade: 'evento',
      entidadeId: id,
      resumo: `${verbo} o evento “${dados.titulo}”`,
      depois: paraJson(dados),
    });
    return { ok: true, id };
  });
}

export async function atualizarEvento(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  dados: DadosDoEvento,
): Promise<Resultado<ErroDoEvento>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoEvento>> => {
    const atual = await tx.evento.findFirst({ where: { id }, select: CAMPOS_DO_EVENTO });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    const mudancas = diferencas(atual, { ...dados });
    if (!mudancas) return { ok: true, id };

    await tx.evento.update({ where: { id }, data: dados });
    const { acao, verbo } = mudancaDePublicacao(atual.publicado, dados.publicado);
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: `evento.${acao}`,
      entidade: 'evento',
      entidadeId: id,
      resumo: `${verbo} o evento “${dados.titulo}”`,
      ...mudancas,
    });
    return { ok: true, id };
  });
}

export async function excluirEvento(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<Resultado<ErroDoEvento>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoEvento>> => {
    const atual = await tx.evento.findFirst({ where: { id } });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    await tx.evento.delete({ where: { id } });
    // O registro inteiro fica na auditoria: dá para recuperar o evento se foi engano.
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'evento.excluido',
      entidade: 'evento',
      entidadeId: id,
      resumo: `Excluiu o evento “${atual.titulo}”`,
      antes: paraJson(atual),
    });
    return { ok: true, id };
  });
}

export const EVENTOS_DO_PAINEL_POR_PAGINA = 20;

/** Próximos: os que ainda não terminaram (inclusive os de hoje); passados: o resto. */
export type PeriodoDaAgenda = 'proximos' | 'passados' | 'todos';

export interface FiltrosDaAgenda {
  periodo: PeriodoDaAgenda;
  situacao?: SituacaoDePublicacao | null;
  /** Trecho do título. */
  busca?: string | null;
}

/**
 * Terminou antes de `instante` ou não? Sem fim, vale o início. Escrito com os dois
 * lados explícitos: um `NOT` sobre o `OR` deixaria de fora os eventos sem fim (no
 * SQL, comparar com nulo não é verdadeiro nem falso).
 */
function periodo(qual: 'proximos' | 'passados', instante: Date): Prisma.EventoWhereInput {
  return qual === 'proximos'
    ? { OR: [{ fim: { gte: instante } }, { fim: null, inicio: { gte: instante } }] }
    : { OR: [{ fim: { lt: instante } }, { fim: null, inicio: { lt: instante } }] };
}

/**
 * Eventos do órgão (inclusive os não publicados). `aPartirDe` separa próximos e
 * passados: o painel passa o começo do dia no fuso do órgão. Próximos vêm do mais
 * perto ao mais longe; passados e todos, do mais recente ao mais antigo.
 */
export async function listarEventosDoPainel(
  orgaoId: string,
  filtros: FiltrosDaAgenda,
  aPartirDe: Date,
  pagina = 1,
  porPagina = EVENTOS_DO_PAINEL_POR_PAGINA,
) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  const condicoes: Prisma.EventoWhereInput[] = [];
  if (filtros.periodo !== 'todos') condicoes.push(periodo(filtros.periodo, aPartirDe));
  if (filtros.situacao) condicoes.push({ publicado: filtros.situacao === 'publicado' });
  if (filtros.busca) condicoes.push({ titulo: { contains: filtros.busca, mode: 'insensitive' } });
  const where: Prisma.EventoWhereInput = { AND: condicoes };
  const sentido = filtros.periodo === 'proximos' ? 'asc' : 'desc';

  return comOrgao(orgaoId, async (tx) => {
    const total = await tx.evento.count({ where });
    const itens = await tx.evento.findMany({
      where,
      orderBy: [{ inicio: sentido }, { titulo: 'asc' }, { id: 'asc' }],
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: { id: true, titulo: true, tipo: true, inicio: true, fim: true, local: true, publicado: true },
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}

export async function obterEventoDoPainel(orgaoId: string, id: string) {
  return comOrgao(orgaoId, (tx) => tx.evento.findFirst({ where: { id }, select: { id: true, ...CAMPOS_DO_EVENTO } }));
}

/** Tipos já usados pelo órgão, para sugerir no formulário (cada regimento tem os seus nomes). */
export async function listarTiposDeEvento(orgaoId: string): Promise<string[]> {
  const linhas = await comOrgao(orgaoId, (tx) =>
    tx.evento.findMany({
      where: { tipo: { not: null } },
      distinct: ['tipo'],
      orderBy: { tipo: 'asc' },
      select: { tipo: true },
      take: 50,
    }),
  );
  return linhas.flatMap((linha) => (linha.tipo ? [linha.tipo] : []));
}

/** Para a página inicial do painel: próximos eventos no portal e eventos não publicados. */
export async function resumoDaAgenda(orgaoId: string, aPartirDe: Date): Promise<{ proximos: number; rascunhos: number }> {
  return comOrgao(orgaoId, async (tx) => ({
    proximos: await tx.evento.count({ where: { AND: [{ publicado: true }, periodo('proximos', aPartirDe)] } }),
    rascunhos: await tx.evento.count({ where: { publicado: false } }),
  }));
}
