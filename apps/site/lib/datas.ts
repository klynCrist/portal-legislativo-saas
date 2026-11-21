/** Fuso horário do órgão pela UF (sem horário de verão desde 2019). O resto do país usa o de Brasília. */
const FUSOS: Record<string, string> = {
  AC: 'America/Rio_Branco',
  AM: 'America/Manaus',
  RR: 'America/Boa_Vista',
  RO: 'America/Porto_Velho',
  MT: 'America/Cuiaba',
  MS: 'America/Campo_Grande',
};

export function fusoDaUf(uf: string): string {
  return FUSOS[uf.toUpperCase()] ?? 'America/Sao_Paulo';
}

/** "1 de dezembro" vira "1º de dezembro": o primeiro dia do mês leva o ordinal. */
export function comOrdinalNoDiaPrimeiro(texto: string): string {
  return texto.replace(/(^|\D)1 de /g, (_, antes: string) => `${antes}1º de `);
}

/** "21 de novembro de 2026", no fuso do órgão (uma notícia das 23h30 em Cuiabá não "pula" de dia). */
export function dataPorExtenso(data: Date, uf: string): string {
  return comOrdinalNoDiaPrimeiro(
    new Intl.DateTimeFormat('pt-BR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: fusoDaUf(uf),
    }).format(data),
  );
}

const FORMATO_CURTO = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const FORMATO_POR_EXTENSO = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * Datas civis (coluna `@db.Date`, ex.: data de um documento) chegam como meia-noite
 * UTC; formatar no fuso do órgão voltaria um dia. Por isso, sempre em UTC.
 */
export function dataCivil(data: Date): string {
  return FORMATO_CURTO.format(data);
}

export function dataCivilPorExtenso(data: Date): string {
  return comOrdinalNoDiaPrimeiro(FORMATO_POR_EXTENSO.format(data));
}
