import { COLUNAS_DO_ARQUIVO_ENVIADO, RESUMO_DO_ARQUIVO, type ResumoDoArquivo, separarArquivo } from './arquivos';
import { Prisma } from './generated/prisma/client';
import { comOrgao, type TransacaoDoOrgao } from './orgao';
import { contemOsTermos } from './termos-de-busca';

export const DOCUMENTOS_POR_PAGINA = 10;

export interface FiltrosDeDocumentos {
  /** Slug do tipo (ex.: "lei-ordinaria"). */
  tipo?: string | null;
  ano?: number | null;
  /** Saída de `termosDeBusca`: número, ementa, autoria, situação ou tipo. */
  termos?: string[];
}

export interface ResumoDeDocumento {
  tipo: string;
  tipoSlug: string;
  numero: number;
  ano: number;
  ementa: string;
  /** Data civil (meia-noite UTC): formate sem fuso. */
  data: Date;
  autoria: string | null;
  situacao: string | null;
  /** Texto integral em outro site (conteúdo migrado). */
  arquivoUrl: string | null;
  arquivoFormato: string | null;
  arquivoBytes: number | null;
  /** PDF enviado pelo painel; tem precedência sobre `arquivoUrl`. */
  arquivo: ResumoDoArquivo | null;
}

/** Onde a busca procura: tipo, "número/ano", ementa, autoria e situação. */
const TEXTO_DO_DOCUMENTO = Prisma.sql`concat_ws(' ', t.nome, d.numero::text || '/' || d.ano::text, d.ementa, d.autoria, d.situacao)`;

/**
 * Documentos publicados, do mais recente para o mais antigo. SQL próprio porque a
 * busca sem acentos (`normalizar_busca`) não cabe no `where` do Prisma; o RLS vale
 * igual, já que a consulta roda na transação do órgão.
 */
export async function consultarDocumentos(
  tx: TransacaoDoOrgao,
  filtros: FiltrosDeDocumentos,
  limite: number,
  deslocamento = 0,
): Promise<{ itens: ResumoDeDocumento[]; total: number }> {
  const condicoes = [Prisma.sql`d.publicado`];
  if (filtros.tipo) condicoes.push(Prisma.sql`t.slug = ${filtros.tipo}`);
  if (filtros.ano) condicoes.push(Prisma.sql`d.ano = ${filtros.ano}`);
  if (filtros.termos?.length) condicoes.push(contemOsTermos(TEXTO_DO_DOCUMENTO, filtros.termos));

  type Linha = Omit<ResumoDeDocumento, 'arquivo'> & Parameters<typeof separarArquivo>[0] & { total: number };
  const linhas = await tx.$queryRaw<Linha[]>`
    SELECT t.nome AS tipo, t.slug AS "tipoSlug", d.numero, d.ano, d.ementa, d.data, d.autoria, d.situacao,
           d.arquivo_url AS "arquivoUrl", d.arquivo_formato AS "arquivoFormato", d.arquivo_bytes AS "arquivoBytes",
           ${COLUNAS_DO_ARQUIVO_ENVIADO}, (count(*) OVER ())::int AS total
    FROM documento_legislativo d
    JOIN tipo_documento t ON t.id = d.tipo_id
    LEFT JOIN arquivo a ON a.id = d.arquivo_id
    WHERE ${Prisma.join(condicoes, ' AND ')}
    ORDER BY d.data DESC, d.ano DESC, d.numero DESC
    LIMIT ${limite} OFFSET ${deslocamento}`;

  return { itens: linhas.map(({ total, ...documento }) => separarArquivo(documento)), total: linhas[0]?.total ?? 0 };
}

export async function listarDocumentos(
  orgaoId: string,
  filtros: FiltrosDeDocumentos,
  pagina = 1,
  porPagina = DOCUMENTOS_POR_PAGINA,
) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  return comOrgao(orgaoId, async (tx) => {
    const resultado = await consultarDocumentos(tx, filtros, porPagina, (paginaAtual - 1) * porPagina);
    // Página além do fim: a contagem vem vazia junto com as linhas, então conta de novo.
    const total =
      resultado.itens.length === 0 && paginaAtual > 1 ? (await consultarDocumentos(tx, filtros, 1)).total : resultado.total;
    return {
      itens: resultado.itens,
      total,
      pagina: paginaAtual,
      totalDePaginas: Math.max(1, Math.ceil(total / porPagina)),
    };
  });
}

/** Opções dos filtros: só tipos e anos que têm documento publicado. */
export async function obterFiltrosDeDocumentos(orgaoId: string) {
  return comOrgao(orgaoId, async (tx) => {
    const tipos = await tx.tipoDocumento.findMany({
      where: { documentos: { some: { publicado: true } } },
      orderBy: [{ ordem: 'asc' }, { nome: 'asc' }],
      select: { nome: true, slug: true },
    });
    const anos = await tx.documentoLegislativo.findMany({
      where: { publicado: true },
      distinct: ['ano'],
      orderBy: { ano: 'desc' },
      select: { ano: true },
    });
    return { tipos, anos: anos.map((linha) => linha.ano) };
  });
}

export async function obterDocumento(orgaoId: string, tipo: string, ano: number, numero: number) {
  return comOrgao(orgaoId, (tx) =>
    tx.documentoLegislativo.findFirst({
      where: { publicado: true, ano, numero, tipo: { slug: tipo } },
      include: { tipo: { select: { nome: true, slug: true } }, arquivo: { select: RESUMO_DO_ARQUIVO } },
    }),
  );
}
