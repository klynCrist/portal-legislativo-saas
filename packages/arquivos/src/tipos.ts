/** Tipos aceitos. SVG fica de fora de propósito: pode carregar script. */
export const TIPOS_ACEITOS = {
  'image/jpeg': { extensao: 'jpg', imagem: true },
  'image/png': { extensao: 'png', imagem: true },
  'image/webp': { extensao: 'webp', imagem: true },
  'application/pdf': { extensao: 'pdf', imagem: false },
} as const;

export type TipoDeArquivo = keyof typeof TIPOS_ACEITOS;

export const LIMITE_DE_IMAGEM = 10 * 1024 * 1024;
export const LIMITE_DE_DOCUMENTO = 20 * 1024 * 1024;

function texto(dados: Uint8Array, inicio: number, fim: number): string {
  return String.fromCharCode(...dados.subarray(inicio, fim));
}

const ASSINATURA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * Tipo pelo conteúdo (a assinatura no começo do arquivo), nunca pelo nome nem pelo
 * que o navegador declara: um programa renomeado para .jpg não passa.
 */
export function detectarTipo(dados: Uint8Array): TipoDeArquivo | null {
  if (dados.length >= 3 && dados[0] === 0xff && dados[1] === 0xd8 && dados[2] === 0xff) return 'image/jpeg';
  if (dados.length >= 8 && ASSINATURA_PNG.every((byte, i) => dados[i] === byte)) return 'image/png';
  if (dados.length >= 12 && texto(dados, 0, 4) === 'RIFF' && texto(dados, 8, 12) === 'WEBP') return 'image/webp';
  if (dados.length >= 5 && texto(dados, 0, 5) === '%PDF-') return 'application/pdf';
  return null;
}

export function ehImagem(tipo: string): boolean {
  return tipo.startsWith('image/');
}

/** "PDF", "JPG"...: o formato que o link de um arquivo mostra (eMAG). `null` para tipo desconhecido. */
export function formatoDoTipo(tipo: string): string | null {
  return Object.hasOwn(TIPOS_ACEITOS, tipo) ? TIPOS_ACEITOS[tipo as TipoDeArquivo].extensao.toUpperCase() : null;
}
