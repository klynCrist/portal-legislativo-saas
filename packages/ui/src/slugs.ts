/** Endereço amigável: minúsculas, sem acentos, palavras separadas por hífen. */
export const SLUG_DE_CONTEUDO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "Sessão aprova o Orçamento!" → "sessao-aprova-o-orcamento" (no máximo `maximo` letras, sem cortar no hífen). */
export function gerarSlug(texto: string, maximo = 80): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maximo)
    .replace(/-+$/, '');
}
