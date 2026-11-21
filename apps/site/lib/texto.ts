/** Parágrafos de um texto livre: separados por linha em branco, sem espaços sobrando. */
export function paragrafos(texto: string | null | undefined): string[] {
  if (!texto) return [];
  return texto
    .split(/\n\s*\n/)
    .map((paragrafo) => paragrafo.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** Só os dígitos de um telefone, para o link `tel:`. */
export function digitosDoTelefone(telefone: string): string {
  return telefone.replace(/\D/g, '');
}

/** Primeira letra maiúscula: "terça-feira, ..." no começo da frase. */
export function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
