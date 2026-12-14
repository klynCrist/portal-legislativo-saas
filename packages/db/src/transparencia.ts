/**
 * Transparência na vitrine: as seções com quantos itens cada uma tem e a página de cada
 * seção, paginada e com filtro por ano e palavra. Só o que está publicado. SQL próprio
 * porque o ano calculado e a busca sem acentos não cabem no `where` do Prisma; o RLS vale
 * igual, já que tudo roda na transação do órgão.
 */
import { COLUNAS_DO_ARQUIVO_ENVIADO, type ResumoDoArquivo, separarArquivo } from './arquivos';
import { type CategoriaTransparencia, Prisma } from './generated/prisma/client';
import { comOrgao, type TransacaoDoOrgao } from './orgao';
import { SECOES_DA_TRANSPARENCIA } from './rotulos';
import { contemOsTermos } from './termos-de-busca';

export interface ItemDeTransparencia {
  id: string;
  titulo: string;
  descricao: string | null;
  /** Página de outro sistema ou arquivo hospedado fora. */
  url: string | null;
  /** Formato e tamanho do arquivo hospedado fora (conteúdo migrado). */
  formato: string | null;
  bytes: number | null;
  /** Período a que se refere (ex.: "2º quadrimestre de 2026"). */
  referencia: string | null;
  /** Data civil da publicação (meia-noite UTC): formate sem fuso. */
  data: Date | null;
  /** PDF enviado pelo painel; tem precedência sobre `url`. */
  arquivo: ResumoDoArquivo | null;
}

export interface FiltrosDaSecaoDaTransparencia {
  /** Ano do item: o da data ou, sem data, o escrito na referência ou no título. */
  ano?: number | null;
  /** Saída de `termosDeBusca`: título, descrição, referência ou ano. */
  termos?: string[];
}

export interface SecaoPublicadaDaTransparencia {
  categoria: CategoriaTransparencia;
  /** Itens publicados na seção. */
  total: number;
  /** Data do item mais recente (data civil); `null` quando nenhum tem data. */
  ultimaPublicacao: Date | null;
}

/** O último ano (19xx ou 20xx) escrito no texto, fora de um número maior; NULL se não houver. */
function ultimoAnoEscrito(coluna: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`substring(${coluna} FROM '.*(?:^|[^0-9])((?:19|20)[0-9]{2})(?:[^0-9]|$)')::int`;
}

/**
 * Ano do item, para ordenar e filtrar: o da data de publicação ou, sem data, o último ano
 * escrito na referência ou no título. O conteúdo migrado quase nunca tem data, mas
 * "Concurso Público 2024" e "RGF: 3º quadrimestre de 2026" dizem o ano.
 */
const ANO_DO_ITEM = Prisma.sql`COALESCE(EXTRACT(YEAR FROM i.data)::int, ${ultimoAnoEscrito(Prisma.sql`i.referencia`)}, ${ultimoAnoEscrito(Prisma.sql`i.titulo`)})`;

/** Os itens (`i`) com o ano de cada um (`x.ano`), para o `FROM` do SQL próprio. */
export const ITENS_COM_ANO = Prisma.sql`item_transparencia i CROSS JOIN LATERAL (SELECT ${ANO_DO_ITEM} AS ano) x`;

/**
 * Ordem dos itens: a que o órgão escolheu no painel (`ordem`, menor primeiro) e, no empate,
 * os mais recentes primeiro, pelo ano e depois pela data. No mesmo ano e na mesma data (ou
 * sem data), o título de trás para a frente põe o "3º quadrimestre" antes do "2º"; sem ano,
 * fica a ordem alfabética. O `id` desempata de vez: a paginação não repete nem pula itens.
 */
export const ORDEM_DOS_ITENS = Prisma.sql`i.ordem, x.ano DESC NULLS LAST, i.data DESC NULLS LAST,
  CASE WHEN x.ano IS NOT NULL THEN normalizar_busca(i.titulo) END DESC, normalizar_busca(i.titulo), i.id`;

function condicoesDaSecao(categoria: CategoriaTransparencia, filtros: FiltrosDaSecaoDaTransparencia): Prisma.Sql {
  const condicoes = [Prisma.sql`i.publicado`, Prisma.sql`i.categoria = ${categoria}::"CategoriaTransparencia"`];
  if (filtros.ano) condicoes.push(Prisma.sql`x.ano = ${filtros.ano}`);
  if (filtros.termos?.length) {
    condicoes.push(contemOsTermos(Prisma.sql`concat_ws(' ', i.titulo, i.descricao, i.referencia, x.ano::text)`, filtros.termos));
  }
  return Prisma.join(condicoes, ' AND ');
}

async function consultarItens(
  tx: TransacaoDoOrgao,
  categoria: CategoriaTransparencia,
  filtros: FiltrosDaSecaoDaTransparencia,
  limite: number,
  deslocamento: number,
): Promise<{ itens: ItemDeTransparencia[]; total: number }> {
  type Linha = Omit<ItemDeTransparencia, 'arquivo'> & Parameters<typeof separarArquivo>[0] & { total: number };
  const linhas = await tx.$queryRaw<Linha[]>`
    SELECT i.id, i.titulo, i.descricao, i.url, i.formato, i.bytes, i.referencia, i.data,
           ${COLUNAS_DO_ARQUIVO_ENVIADO}, (count(*) OVER ())::int AS total
    FROM ${ITENS_COM_ANO}
    LEFT JOIN arquivo a ON a.id = i.arquivo_id
    WHERE ${condicoesDaSecao(categoria, filtros)}
    ORDER BY ${ORDEM_DOS_ITENS}
    LIMIT ${limite} OFFSET ${deslocamento}`;

  return { itens: linhas.map(({ total, ...item }) => separarArquivo(item)), total: linhas[0]?.total ?? 0 };
}

/** Itens publicados de uma seção, uma página por vez, na ordem de `ORDEM_DOS_ITENS`. */
export async function listarItensDaTransparencia(
  orgaoId: string,
  categoria: CategoriaTransparencia,
  filtros: FiltrosDaSecaoDaTransparencia = {},
  pagina = 1,
  porPagina = 20,
) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  return comOrgao(orgaoId, async (tx) => {
    const resultado = await consultarItens(tx, categoria, filtros, porPagina, (paginaAtual - 1) * porPagina);
    // Página além do fim: a contagem vem vazia junto com as linhas, então conta de novo.
    const total =
      resultado.itens.length === 0 && paginaAtual > 1 ? (await consultarItens(tx, categoria, filtros, 1, 0)).total : resultado.total;
    return {
      itens: resultado.itens,
      total,
      pagina: paginaAtual,
      totalDePaginas: Math.max(1, Math.ceil(total / porPagina)),
    };
  });
}

/** Anos com item publicado na seção, do mais recente ao mais antigo: as opções do filtro. */
export async function anosDaSecaoDaTransparencia(orgaoId: string, categoria: CategoriaTransparencia): Promise<number[]> {
  return comOrgao(orgaoId, async (tx) => {
    const linhas = await tx.$queryRaw<{ ano: number }[]>`
      SELECT DISTINCT x.ano
      FROM ${ITENS_COM_ANO}
      WHERE ${condicoesDaSecao(categoria, {})} AND x.ano IS NOT NULL
      ORDER BY x.ano DESC`;
    return linhas.map((linha) => linha.ano);
  });
}

/** Seções com algum item publicado, na ordem da página, com quantos itens cada uma tem. */
export async function secoesPublicadasDaTransparencia(orgaoId: string): Promise<SecaoPublicadaDaTransparencia[]> {
  const grupos = await comOrgao(orgaoId, (tx) =>
    tx.itemTransparencia.groupBy({
      by: ['categoria'],
      where: { publicado: true },
      _count: { _all: true },
      _max: { data: true },
    }),
  );
  const ordem = Object.keys(SECOES_DA_TRANSPARENCIA);
  return grupos
    .map((grupo) => ({ categoria: grupo.categoria, total: grupo._count._all, ultimaPublicacao: grupo._max.data }))
    .sort((a, b) => ordem.indexOf(a.categoria) - ordem.indexOf(b.categoria));
}
