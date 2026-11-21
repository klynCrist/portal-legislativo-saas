import { enderecoDoArquivo, formatoDoTipo } from '@portal/arquivos';
import type { ResumoDoArquivo } from '@portal/db';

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

export interface LinkDoArquivo {
  href: string;
  /** "PDF, 182 KB", quando se sabe: o eMAG pede o formato e o tamanho no link de um arquivo. */
  descricao: string | null;
  /** Site de destino, quando o link é uma página de outro sistema. */
  site: string | null;
}

/**
 * Link do arquivo enviado pelo painel ou, sem ele, do endereço externo (conteúdo
 * migrado, sistema de outro órgão). Endereço externo sem formato é uma página.
 */
export function linkDoArquivo(
  enviado: ResumoDoArquivo | null,
  externo: { url: string | null; formato: string | null; bytes: number | null },
): LinkDoArquivo | null {
  if (enviado) {
    return {
      href: enderecoDoArquivo(enviado),
      descricao: descricaoDoArquivo(formatoDoTipo(enviado.tipo), enviado.bytes),
      site: null,
    };
  }
  if (!externo.url) return null;
  return {
    href: externo.url,
    descricao: descricaoDoArquivo(externo.formato, externo.bytes),
    site: externo.formato ? null : siteDoEndereco(externo.url),
  };
}

/** O que vai entre parênteses depois do link: "PDF, 182 KB" ou "site externo: pncp.gov.br". */
export function complementoDoLink(link: LinkDoArquivo): string | null {
  return link.descricao ?? (link.site ? `site externo: ${link.site}` : null);
}
