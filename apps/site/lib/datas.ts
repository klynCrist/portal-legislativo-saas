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

/** "21 de novembro de 2026", no fuso do órgão (uma notícia das 23h30 em Cuiabá não "pula" de dia). */
export function dataPorExtenso(data: Date, uf: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: fusoDaUf(uf),
  }).format(data);
}
