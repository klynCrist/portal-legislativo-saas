import { describe, expect, it } from 'vitest';
import { detectarTipo, formatoDoTipo } from './tipos';

const bytes = (...valores: number[]) => Uint8Array.from(valores);
const texto = (conteudo: string) => Uint8Array.from(conteudo, (c) => c.charCodeAt(0));

describe('detectarTipo', () => {
  it('reconhece pela assinatura do conteúdo', () => {
    expect(detectarTipo(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg');
    expect(detectarTipo(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe('image/png');
    expect(detectarTipo(texto('RIFF\u0000\u0000\u0000\u0000WEBPVP8 '))).toBe('image/webp');
    expect(detectarTipo(texto('%PDF-1.7\n'))).toBe('application/pdf');
  });

  it('recusa o que não conhece, inclusive SVG e programa renomeado', () => {
    expect(detectarTipo(texto('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'))).toBeNull();
    expect(detectarTipo(texto('MZ\u0090\u0000'))).toBeNull();
    expect(detectarTipo(texto('GIF89a'))).toBeNull();
    expect(detectarTipo(new Uint8Array())).toBeNull();
  });
});

describe('formatoDoTipo', () => {
  it('dá o formato que o link mostra, e nada para tipo desconhecido', () => {
    expect(formatoDoTipo('application/pdf')).toBe('PDF');
    expect(formatoDoTipo('image/jpeg')).toBe('JPG');
    expect(formatoDoTipo('text/html')).toBeNull();
    expect(formatoDoTipo('toString')).toBeNull();
  });
});
