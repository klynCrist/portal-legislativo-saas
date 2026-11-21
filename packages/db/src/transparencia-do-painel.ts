/**
 * Transparência no Painel do Órgão: links para outros sistemas (portal contábil,
 * folha, licitações) e arquivos (relatórios fiscais, balanços). O PDF precisa ser do
 * mesmo órgão e a auditoria vai na mesma transação da alteração.
 */
import { arquivoDoOrgao, RESUMO_DO_ARQUIVO } from './arquivos';
import { type AutorDaAlteracao, diferencas, paraJson, registrarAuditoria } from './auditoria';
import type { CategoriaTransparencia, Prisma } from './generated/prisma/client';
import { mudancaDePublicacao, type Resultado, type SituacaoDePublicacao } from './gravacao';
import { comOrgao, type TransacaoDoOrgao } from './orgao';

export interface DadosDoItemDeTransparencia {
  categoria: CategoriaTransparencia;
  titulo: string;
  descricao: string | null;
  /** Página de outro sistema ou arquivo hospedado fora; não é gravado quando há PDF enviado. */
  url: string | null;
  /** PDF enviado pelo painel (do mesmo órgão). */
  arquivoId: string | null;
  /** Período a que se refere (ex.: "2º quadrimestre de 2026"). */
  referencia: string | null;
  /** Data civil da publicação, à meia-noite UTC. */
  data: Date | null;
  /** Menor primeiro, dentro da seção; empate, os mais novos primeiro. */
  ordem: number;
  publicado: boolean;
}

export type ErroDoItem = 'arquivo-inexistente' | 'link-ou-arquivo' | 'nao-encontrado';

const CAMPOS_DO_ITEM = {
  categoria: true,
  titulo: true,
  descricao: true,
  url: true,
  arquivoId: true,
  referencia: true,
  data: true,
  ordem: true,
  publicado: true,
} as const;

/**
 * Colunas do link. Com PDF enviado, o link sai. O formato e o tamanho de um arquivo
 * hospedado fora (vindos da migração) só ficam enquanto o link for o mesmo.
 */
function colunasDoLink(dados: DadosDoItemDeTransparencia, linkAtual: string | null | undefined) {
  const url = dados.arquivoId ? null : dados.url;
  if (url !== null && url === linkAtual) return { ...dados, url };
  return { ...dados, url, formato: null, bytes: null };
}

async function conferirReferencias(tx: TransacaoDoOrgao, dados: DadosDoItemDeTransparencia): Promise<ErroDoItem | null> {
  if (dados.arquivoId) return (await arquivoDoOrgao(tx, dados.arquivoId, 'pdf')) ? null : 'arquivo-inexistente';
  return dados.url ? null : 'link-ou-arquivo';
}

export async function criarItemDeTransparencia(
  orgaoId: string,
  autor: AutorDaAlteracao,
  dados: DadosDoItemDeTransparencia,
): Promise<Resultado<ErroDoItem>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoItem>> => {
    const erro = await conferirReferencias(tx, dados);
    if (erro) return { ok: false, erro };

    const colunas = colunasDoLink(dados, undefined);
    const { id } = await tx.itemTransparencia.create({ data: { orgaoId, ...colunas }, select: { id: true } });
    const { acao, verbo } = mudancaDePublicacao(null, dados.publicado);
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: `item_transparencia.${acao}`,
      entidade: 'item_transparencia',
      entidadeId: id,
      resumo: `${verbo} o item de transparência “${dados.titulo}”`,
      depois: paraJson(colunas),
    });
    return { ok: true, id };
  });
}

export async function atualizarItemDeTransparencia(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  dados: DadosDoItemDeTransparencia,
): Promise<Resultado<ErroDoItem>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoItem>> => {
    const atual = await tx.itemTransparencia.findFirst({ where: { id }, select: CAMPOS_DO_ITEM });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    const erro = await conferirReferencias(tx, dados);
    if (erro) return { ok: false, erro };

    const colunas = colunasDoLink(dados, atual.url);
    const mudancas = diferencas(atual, { ...dados, url: colunas.url });
    if (!mudancas) return { ok: true, id };

    await tx.itemTransparencia.update({ where: { id }, data: colunas });
    const { acao, verbo } = mudancaDePublicacao(atual.publicado, dados.publicado);
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: `item_transparencia.${acao}`,
      entidade: 'item_transparencia',
      entidadeId: id,
      resumo: `${verbo} o item de transparência “${dados.titulo}”`,
      ...mudancas,
    });
    return { ok: true, id };
  });
}

export async function excluirItemDeTransparencia(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<Resultado<ErroDoItem>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoItem>> => {
    const atual = await tx.itemTransparencia.findFirst({ where: { id } });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    await tx.itemTransparencia.delete({ where: { id } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'item_transparencia.excluido',
      entidade: 'item_transparencia',
      entidadeId: id,
      resumo: `Excluiu o item de transparência “${atual.titulo}”`,
      antes: paraJson(atual),
    });
    return { ok: true, id };
  });
}

export const ITENS_DE_TRANSPARENCIA_POR_PAGINA = 20;

export interface FiltrosDaTransparencia {
  categoria?: CategoriaTransparencia | null;
  situacao?: SituacaoDePublicacao | null;
  /** Trecho do título ou da referência. */
  busca?: string | null;
}

/** Itens do órgão (inclusive os não publicados), na ordem em que aparecem no portal. */
export async function listarTransparenciaDoPainel(
  orgaoId: string,
  filtros: FiltrosDaTransparencia,
  pagina = 1,
  porPagina = ITENS_DE_TRANSPARENCIA_POR_PAGINA,
) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  const condicoes: Prisma.ItemTransparenciaWhereInput[] = [];
  if (filtros.categoria) condicoes.push({ categoria: filtros.categoria });
  if (filtros.situacao) condicoes.push({ publicado: filtros.situacao === 'publicado' });
  if (filtros.busca) {
    condicoes.push({
      OR: [
        { titulo: { contains: filtros.busca, mode: 'insensitive' } },
        { referencia: { contains: filtros.busca, mode: 'insensitive' } },
      ],
    });
  }
  const where: Prisma.ItemTransparenciaWhereInput = { AND: condicoes };

  return comOrgao(orgaoId, async (tx) => {
    const total = await tx.itemTransparencia.count({ where });
    const itens = await tx.itemTransparencia.findMany({
      where,
      orderBy: [{ categoria: 'asc' }, { ordem: 'asc' }, { data: { sort: 'desc', nulls: 'last' } }, { titulo: 'asc' }, { id: 'asc' }],
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: { id: true, categoria: true, titulo: true, referencia: true, data: true, publicado: true, url: true, arquivoId: true },
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}

export async function obterItemDeTransparenciaDoPainel(orgaoId: string, id: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.itemTransparencia.findFirst({
      where: { id },
      select: { id: true, ...CAMPOS_DO_ITEM, arquivo: { select: { id: true, ...RESUMO_DO_ARQUIVO } } },
    }),
  );
}

/** Para a página inicial do painel. */
export async function resumoDaTransparencia(orgaoId: string): Promise<{ publicados: number; rascunhos: number }> {
  return comOrgao(orgaoId, async (tx) => ({
    publicados: await tx.itemTransparencia.count({ where: { publicado: true } }),
    rascunhos: await tx.itemTransparencia.count({ where: { publicado: false } }),
  }));
}
