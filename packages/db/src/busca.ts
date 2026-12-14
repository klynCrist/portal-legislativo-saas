import { COLUNAS_DO_ARQUIVO_ENVIADO, type ResumoDoArquivo, separarArquivo } from './arquivos';
import { consultarDocumentos, type ResumoDeDocumento } from './documentos';
import { type CategoriaTransparencia, Prisma } from './generated/prisma/client';
import { comOrgao, type TransacaoDoOrgao } from './orgao';
import { contemOsTermos, contemOsTermosNormalizados } from './termos-de-busca';
import { ITENS_COM_ANO, ORDEM_DOS_ITENS } from './transparencia';

/** Seções da página de busca, na ordem em que aparecem. As páginas fixas do template ficam com a vitrine. */
export const SECOES_DA_BUSCA = ['noticias', 'documentos', 'agenda', 'vereadores', 'comissoes', 'transparencia'] as const;
export type SecaoDaBusca = (typeof SECOES_DA_BUSCA)[number];

export interface ResultadoDaSecao<T> {
  total: number;
  itens: T[];
}

export interface ResultadosDaBusca {
  noticias?: ResultadoDaSecao<{ titulo: string; slug: string; resumo: string | null; publicadaEm: Date }>;
  documentos?: ResultadoDaSecao<ResumoDeDocumento>;
  agenda?: ResultadoDaSecao<{ id: string; titulo: string; tipo: string | null; inicio: Date; local: string | null }>;
  vereadores?: ResultadoDaSecao<{ nome: string; slug: string; partido: string | null }>;
  comissoes?: ResultadoDaSecao<{ nome: string; slug: string; descricao: string | null }>;
  transparencia?: ResultadoDaSecao<{
    id: string;
    titulo: string;
    url: string | null;
    categoria: CategoriaTransparencia;
    formato: string | null;
    bytes: number | null;
    arquivo: ResumoDoArquivo | null;
  }>;
}

/** Roda a consulta (que traz `total` em cada linha, via `count(*) OVER ()`) e separa a contagem. */
async function consultar<T>(tx: TransacaoDoOrgao, consulta: Prisma.Sql): Promise<ResultadoDaSecao<T>> {
  const linhas = await tx.$queryRaw<(T & { total: number })[]>(consulta);
  return { total: linhas[0]?.total ?? 0, itens: linhas.map(({ total, ...item }) => item as T) };
}

/**
 * Páginas próprias no ar (Fase 8a) com os termos no título ou no texto, que a publicação
 * grava sem as marcações (`texto_busca`). A busca as mostra com as páginas do portal.
 */
export async function buscarPaginasProprias(orgaoId: string, termos: string[], limite = 20): Promise<{ slug: string; titulo: string }[]> {
  if (termos.length === 0) return [];
  return comOrgao(orgaoId, (tx) =>
    tx.$queryRaw<{ slug: string; titulo: string }[]>(Prisma.sql`
      SELECT slug, titulo
      FROM pagina
      WHERE publicada AND slug <> 'inicio' AND ${contemOsTermos(Prisma.sql`concat_ws(' ', titulo, texto_busca)`, termos)}
      ORDER BY titulo
      LIMIT ${limite}`),
  );
}

function paginacao(limite: number, deslocamento: number) {
  return Prisma.sql`LIMIT ${limite} OFFSET ${deslocamento}`;
}

/**
 * Busca o conteúdo público do órgão. Mesmas regras de visibilidade das páginas:
 * notícia publicada e com data no passado, vereador em mandato, comissão ativa e
 * o resto só com `publicado`. Datas comparadas em UTC, como o Prisma grava.
 */
export async function buscar(
  orgaoId: string,
  termos: string[],
  secoes: readonly SecaoDaBusca[] = SECOES_DA_BUSCA,
  limite = 5,
  deslocamento = 0,
): Promise<ResultadosDaBusca> {
  if (termos.length === 0) return {};
  const pagina = paginacao(limite, deslocamento);

  return comOrgao(orgaoId, async (tx) => {
    const resultados: ResultadosDaBusca = {};
    for (const secao of secoes) {
      switch (secao) {
        case 'noticias':
          resultados.noticias = await consultar(
            tx,
            Prisma.sql`
              SELECT titulo, slug, resumo, publicada_em AS "publicadaEm", (count(*) OVER ())::int AS total
              FROM noticia
              WHERE status = 'PUBLICADA' AND publicada_em <= (now() AT TIME ZONE 'UTC')
                AND ${contemOsTermosNormalizados(Prisma.sql`texto_normalizado`, termos)}
              ORDER BY publicada_em DESC ${pagina}`,
          );
          break;
        case 'documentos':
          resultados.documentos = await consultarDocumentos(tx, { termos }, limite, deslocamento);
          break;
        case 'agenda':
          resultados.agenda = await consultar(
            tx,
            Prisma.sql`
              SELECT id, titulo, tipo, inicio, local, (count(*) OVER ())::int AS total
              FROM evento
              WHERE publicado AND ${contemOsTermos(Prisma.sql`concat_ws(' ', titulo, tipo, descricao, local)`, termos)}
              ORDER BY inicio DESC ${pagina}`,
          );
          break;
        case 'vereadores':
          resultados.vereadores = await consultar(
            tx,
            Prisma.sql`
              SELECT nome, slug, partido, (count(*) OVER ())::int AS total
              FROM vereador
              WHERE ativo AND ${contemOsTermos(Prisma.sql`concat_ws(' ', nome, partido)`, termos)}
              ORDER BY ordem, nome ${pagina}`,
          );
          break;
        case 'comissoes':
          resultados.comissoes = await consultar(
            tx,
            Prisma.sql`
              SELECT nome, slug, descricao, (count(*) OVER ())::int AS total
              FROM comissao
              WHERE ativa AND ${contemOsTermos(Prisma.sql`concat_ws(' ', nome, descricao)`, termos)}
              ORDER BY ordem, nome ${pagina}`,
          );
          break;
        case 'transparencia':
          // O nome da seção entra no texto: "licitações" acha os itens de LICITACOES_E_CONTRATOS.
          {
            const encontrados = await consultar<
              Omit<NonNullable<ResultadosDaBusca['transparencia']>['itens'][number], 'arquivo'> &
                Parameters<typeof separarArquivo>[0]
            >(
              tx,
              // Dentro da seção, a mesma ordem da página dela na vitrine.
              Prisma.sql`
                SELECT i.id, i.titulo, i.url, i.categoria, i.formato, i.bytes, ${COLUNAS_DO_ARQUIVO_ENVIADO},
                       (count(*) OVER ())::int AS total
                FROM ${ITENS_COM_ANO}
                LEFT JOIN arquivo a ON a.id = i.arquivo_id
                WHERE i.publicado AND ${contemOsTermos(
                  Prisma.sql`concat_ws(' ', i.titulo, i.descricao, i.referencia, replace(i.categoria::text, '_', ' '))`,
                  termos,
                )}
                ORDER BY i.categoria, ${ORDEM_DOS_ITENS} ${pagina}`,
            );
            resultados.transparencia = { total: encontrados.total, itens: encontrados.itens.map(separarArquivo) };
          }
          break;
      }
    }
    return resultados;
  });
}
