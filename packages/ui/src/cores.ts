/**
 * Cores de tema com contraste garantido (WCAG 2.x, nível AA: 4,5:1 para texto).
 * Usado pela vitrine (tema de cada órgão) e, depois, pelo painel ao salvar as cores.
 */

export const CONTRASTE_MINIMO = 4.5;
export const BRANCO = '#ffffff';
export const PRETO = '#000000';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** `#rgb` ou `#rrggbb` → RGB; null se não for uma cor hexadecimal válida. */
export function hexParaRgb(hex: string): Rgb | null {
  const valor = hex.trim().replace(/^#/, '');
  const cheio = /^[0-9a-f]{3}$/i.test(valor) ? [...valor].map((c) => c + c).join('') : valor;
  if (!/^[0-9a-f]{6}$/i.test(cheio)) return null;
  const n = Number.parseInt(cheio, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbParaHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

/** Luminância relativa (WCAG). */
function luminancia({ r, g, b }: Rgb): number {
  const canal = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Razão de contraste entre duas cores (1 a 21). Cor inválida conta como contraste 1. */
export function contraste(a: string, b: string): number {
  const ra = hexParaRgb(a);
  const rb = hexParaRgb(b);
  if (!ra || !rb) return 1;
  const [clara, escura] = [luminancia(ra), luminancia(rb)].sort((x, y) => y - x) as [number, number];
  return (clara + 0.05) / (escura + 0.05);
}

/** Texto branco ou preto sobre o fundo: branco quando passa no AA, senão o que tiver mais contraste. */
export function corDeTextoPara(fundo: string): string {
  if (contraste(fundo, BRANCO) >= CONTRASTE_MINIMO) return BRANCO;
  return contraste(fundo, PRETO) >= contraste(fundo, BRANCO) ? PRETO : BRANCO;
}

/** Escurece a cor (misturando com preto) até ela ter o contraste mínimo sobre o fundo. */
export function escurecerAteContraste(cor: string, fundo = BRANCO, minimo = CONTRASTE_MINIMO): string {
  const rgb = hexParaRgb(cor);
  if (!rgb) return PRETO;
  for (let passo = 0; passo <= 20; passo++) {
    const fator = 1 - passo * 0.05;
    const candidata = rgbParaHex({ r: rgb.r * fator, g: rgb.g * fator, b: rgb.b * fator });
    if (contraste(candidata, fundo) >= minimo) return candidata;
  }
  return PRETO;
}

export interface TemaAcessivel {
  /** Fundo de faixas e botões (barra de acessibilidade, rodapé). */
  primaria: string;
  /** Texto sobre a cor primária. */
  textoSobrePrimaria: string;
  /** Primária escurecida o bastante para texto e links sobre fundo branco. */
  primariaParaTexto: string;
  /** Cor de destaque (detalhes, faixa do menu). */
  destaque: string;
  textoSobreDestaque: string;
}

export const TEMA_PADRAO = { primaria: '#1e3a8a', destaque: '#b45309' } as const;

/** Monta o tema do órgão; cor ausente ou inválida cai no padrão. */
export function temaAcessivel(primaria?: string | null, destaque?: string | null): TemaAcessivel {
  const base = primaria && hexParaRgb(primaria) ? primaria.toLowerCase() : TEMA_PADRAO.primaria;
  const realce = destaque && hexParaRgb(destaque) ? destaque.toLowerCase() : TEMA_PADRAO.destaque;
  return {
    primaria: base,
    textoSobrePrimaria: corDeTextoPara(base),
    primariaParaTexto: escurecerAteContraste(base),
    destaque: realce,
    textoSobreDestaque: corDeTextoPara(realce),
  };
}

/** Fundo das faixas claras da vitrine (`--color-papel` no globals.css do template). */
export const PAPEL = '#fafaf9';

/**
 * A primária dos textos e links que aparecem tanto no branco quanto no papel das faixas
 * claras: escurece mais um pouco, se preciso, para manter 4,5:1 nos dois fundos. A vitrine
 * usa no tema (`--cor-primaria-forte`) e o Super Admin, na prévia das cores.
 */
export function primariaForte(tema: TemaAcessivel): string {
  return escurecerAteContraste(tema.primariaParaTexto, PAPEL);
}
