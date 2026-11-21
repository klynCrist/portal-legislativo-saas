/** "182 KB", "1,2 MB" */
export function tamanhoDoArquivo(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mega = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024));
  return `${mega} MB`;
}

/** "PDF, 182 KB": o eMAG pede o formato e o tamanho no link de um arquivo. */
export function descricaoDoArquivo(formato: string | null, bytes: number | null): string | null {
  const partes = [formato?.toUpperCase(), bytes ? tamanhoDoArquivo(bytes) : null].filter(Boolean);
  return partes.length > 0 ? partes.join(', ') : null;
}

/** Endereço externo de um link, sem "www.", para o cidadão saber para onde vai. */
export function siteDoEndereco(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}
