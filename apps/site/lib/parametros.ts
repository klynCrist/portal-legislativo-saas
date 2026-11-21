/** Parâmetros da URL chegam como string, lista ou nada: fica só a primeira string. */
export function textoDoParametro(valor: string | string[] | undefined): string | undefined {
  return typeof valor === 'string' ? valor : Array.isArray(valor) ? valor[0] : undefined;
}

/** Inteiro positivo de um parâmetro da URL (ex.: página, ano), ou `null`. */
export function inteiroPositivo(valor: string | string[] | undefined): number | null {
  if (typeof valor !== 'string' || !/^\d{1,9}$/.test(valor)) return null;
  const numero = Number(valor);
  return numero > 0 ? numero : null;
}
