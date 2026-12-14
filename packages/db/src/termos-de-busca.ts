import { Prisma } from './generated/prisma/client';

/** Palavras que não ajudam a achar nada; "nº" vem de buscas como "Lei nº 4.520". */
const PALAVRAS_IGNORADAS = new Set([
  'a',
  'o',
  'as',
  'os',
  'e',
  'de',
  'da',
  'do',
  'das',
  'dos',
  'em',
  'na',
  'no',
  'nas',
  'nos',
  'um',
  'uma',
  'para',
  'por',
  'com',
  'nº',
]);

const MAXIMO_DE_TERMOS = 6;

/**
 * Termos de uma busca digitada pelo cidadão: todos precisam aparecer no texto.
 * Sobram só letras, dígitos e "/", então nenhum termo vira curinga do LIKE.
 * "4.520/2025" vira "4520/2025", que é como o número fica no banco.
 */
export function termosDeBusca(texto: string | null | undefined): string[] {
  if (!texto) return [];
  const termos = texto
    .slice(0, 100)
    .toLowerCase()
    .replace(/(\d)\.(?=\d)/g, '$1')
    .split(/[^\p{L}\p{N}/]+/u)
    .filter((termo) => /[\p{L}\p{N}]/u.test(termo))
    .filter((termo) => termo.length >= 2 || /^\d+$/.test(termo))
    .filter((termo) => !PALAVRAS_IGNORADAS.has(termo));
  return [...new Set(termos)].slice(0, MAXIMO_DE_TERMOS);
}

/**
 * Condição SQL: `texto` contém todos os termos, sem diferenciar maiúsculas nem
 * acentos. Os dois lados passam por `normalizar_busca` (função da migration
 * `agenda_documentos_transparencia`), então "sessao" acha "Sessão".
 */
export function contemOsTermos(texto: Prisma.Sql, termos: string[]): Prisma.Sql {
  return Prisma.sql`normalizar_busca(${texto}) LIKE ALL (SELECT '%' || normalizar_busca(termo) || '%' FROM unnest(${termos}::text[]) AS termo)`;
}

/**
 * O mesmo, para coluna que já guarda o texto normalizado na gravação (ex.:
 * `noticia.texto_normalizado`): nada é refeito linha a linha, e um LIKE por termo deixa o
 * índice de trigramas da coluna atender (com o `LIKE ALL` da subconsulta, o Postgres não usa).
 */
export function contemOsTermosNormalizados(coluna: Prisma.Sql, termos: string[]): Prisma.Sql {
  if (termos.length === 0) return Prisma.sql`TRUE`;
  return Prisma.join(
    termos.map((termo) => Prisma.sql`${coluna} LIKE '%' || normalizar_busca(${termo}) || '%'`),
    ' AND ',
  );
}
