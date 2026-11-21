import { describe, expect, it } from 'vitest';
import { descricaoDoArquivo, siteDoEndereco, tamanhoDoArquivo } from './arquivos';

describe('arquivos', () => {
  it('escreve o tamanho em bytes, KB ou MB', () => {
    expect(tamanhoDoArquivo(800)).toBe('800 bytes');
    expect(tamanhoDoArquivo(182 * 1024)).toBe('182 KB');
    expect(tamanhoDoArquivo(1228 * 1024)).toBe('1,2 MB');
  });

  it('junta formato e tamanho, com o que houver', () => {
    expect(descricaoDoArquivo('pdf', 182 * 1024)).toBe('PDF, 182 KB');
    expect(descricaoDoArquivo('PDF', null)).toBe('PDF');
    expect(descricaoDoArquivo(null, null)).toBeNull();
  });

  it('mostra o site de destino de um link', () => {
    expect(siteDoEndereco('https://www.pncp.gov.br/app')).toBe('pncp.gov.br');
    expect(siteDoEndereco('não é url')).toBeNull();
  });
});
