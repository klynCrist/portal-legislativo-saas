/** "21/11/2026 14:30", no fuso do órgão. */
export function dataHora(data: Date, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: fuso,
  })
    .format(data)
    .replace(',', '');
}

/** Parâmetro da URL como texto (a primeira string, se vier uma lista). */
export function textoDoParametro(valor: string | string[] | undefined): string | undefined {
  return typeof valor === 'string' ? valor : Array.isArray(valor) ? valor[0] : undefined;
}

/** Página da URL: inteiro positivo, ou 1. */
export function paginaDoParametro(valor: string | string[] | undefined): number {
  const texto = textoDoParametro(valor);
  const numero = texto && /^\d{1,6}$/.test(texto) ? Number(texto) : 1;
  return numero > 0 ? numero : 1;
}
