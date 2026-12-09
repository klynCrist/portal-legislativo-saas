/**
 * Links do texto rico: o endereço precisa ser uma página do portal ("/…"), um site
 * (http ou https), um e-mail (mailto:) ou um telefone (tel:). Qualquer outro (javascript:,
 * data:, file:…) é recusado. Sem dependências: o editor do painel usa no navegador.
 */

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const TELEFONE = /^\+?[\d\s().-]{6,25}$/;

/** O endereço normalizado, ou `null` quando o link não pode ter esse endereço. */
export function enderecoDoLink(valor: string | null | undefined): string | null {
  const texto = (valor ?? '').trim();
  if (!texto || texto.length > 2000) return null;

  // Página do portal: caminho absoluto. "//" seria outro site, e "\" o navegador trata como "/".
  if (texto.startsWith('/')) {
    if (texto.startsWith('//') || !caminhoSemCaracteresProibidos(texto)) return null;
    return texto;
  }

  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol === 'https:' || url.protocol === 'http:') {
    if (url.username || url.password || !url.hostname.includes('.')) return null;
    return url.href;
  }
  if (url.protocol === 'mailto:') {
    return EMAIL.test(decodificar(url.pathname)) ? url.href : null;
  }
  if (url.protocol === 'tel:') {
    const numero = decodificar(url.pathname);
    if (!TELEFONE.test(numero)) return null;
    return `tel:${numero.trim().startsWith('+') ? '+' : ''}${numero.replace(/\D/g, '')}`;
  }
  return null;
}

/**
 * O que a pessoa digitou no campo do link, completado: "www.camara.leg.br" ganha o
 * https://, e um e-mail sem mailto: ganha o mailto:. Devolve `null` se não der um endereço
 * aceito.
 */
export function enderecoDigitado(valor: string): string | null {
  const texto = valor.trim();
  if (!texto) return null;
  if (/^www\./i.test(texto)) return enderecoDoLink(`https://${texto}`);
  if (EMAIL.test(texto) && !texto.includes(':')) return enderecoDoLink(`mailto:${texto}`);
  return enderecoDoLink(texto);
}

/** Link para fora do portal (o eMAG pede que isso fique claro para quem lê). */
export function ehLinkExterno(href: string): boolean {
  return /^https?:/i.test(href);
}

/** Sem espaço, caractere de controle, barra invertida, aspas nem sinais de marcação. */
function caminhoSemCaracteresProibidos(texto: string): boolean {
  for (const caractere of texto) {
    const codigo = caractere.codePointAt(0) ?? 0;
    if (codigo <= 0x20 || codigo === 0x7f || '\\<>"'.includes(caractere)) return false;
  }
  return true;
}

function decodificar(texto: string): string {
  try {
    return decodeURIComponent(texto);
  } catch {
    return '';
  }
}
