/**
 * Números de página a mostrar: a primeira, a última e as vizinhas da atual.
 * `null` vira reticências; um buraco de uma página só mostra a própria página.
 */
export function paginasVisiveis(pagina: number, total: number): (number | null)[] {
  const numeros = [...new Set([1, pagina - 1, pagina, pagina + 1, total])]
    .filter((numero) => numero >= 1 && numero <= total)
    .sort((a, b) => a - b);
  const visiveis: (number | null)[] = [];
  for (const [i, numero] of numeros.entries()) {
    const anterior = numeros[i - 1];
    if (anterior !== undefined && numero - anterior === 2) visiveis.push(anterior + 1);
    if (anterior !== undefined && numero - anterior > 2) visiveis.push(null);
    visiveis.push(numero);
  }
  return visiveis;
}

/** Endereço de uma página da lista, mantendo filtros e busca. A página 1 fica sem `?pagina=`. */
export function enderecoDaPagina(caminho: string, numero: number, parametros: Record<string, string | null | undefined> = {}) {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(parametros)) if (valor) busca.set(chave, valor);
  if (numero > 1) busca.set('pagina', String(numero));
  const texto = busca.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}
