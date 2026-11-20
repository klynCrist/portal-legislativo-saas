/** Espaços, tabulação, quebras de linha e outros caracteres de controle. */
function temCaractereInvisivel(texto: string): boolean {
  if (/\s/.test(texto)) return true;
  for (const caractere of texto) {
    const codigo = caractere.codePointAt(0) ?? 0;
    if (codigo < 0x20 || codigo === 0x7f) return true;
  }
  return false;
}

/**
 * Destino depois do login: só caminhos internos do painel. Evita que um link
 * como `/login?destino=//site-falso` leve o servidor para outro site.
 */
export function destinoSeguro(destino: unknown, padrao = '/'): string {
  if (typeof destino !== 'string') return padrao;
  if (!destino.startsWith('/') || destino.startsWith('//') || destino.startsWith('/\\')) return padrao;
  // O navegador ignora tabulação e quebra de linha na URL: "/\t/site" vira "//site".
  if (temCaractereInvisivel(destino)) return padrao;
  if (destino === '/login' || destino.startsWith('/login?') || destino.startsWith('/login/')) return padrao;
  return destino;
}
