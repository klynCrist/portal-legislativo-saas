import { describe, expect, it } from 'vitest';
import { complementoDoLink, descricaoDoArquivo, linkDoArquivo, siteDoEndereco, tamanhoDoArquivo } from './arquivos';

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

  it('prefere o PDF enviado pelo painel ao link externo', () => {
    const enviado = { chave: 'abc', nome: 'lei-12-2026.pdf', tipo: 'application/pdf', bytes: 182 * 1024 };
    const link = linkDoArquivo(enviado, { url: 'https://antigo.test/lei.pdf', formato: 'PDF', bytes: 10 });
    expect(link).toEqual({ href: '/arquivos/abc/lei-12-2026.pdf', descricao: 'PDF, 182 KB', site: null });
    expect(link && complementoDoLink(link)).toBe('PDF, 182 KB');
  });

  it('sem PDF enviado, usa o link externo: arquivo com formato, ou página de outro site', () => {
    expect(linkDoArquivo(null, { url: 'https://antigo.test/lei.pdf', formato: 'pdf', bytes: 2048 })).toMatchObject({
      descricao: 'PDF, 2 KB',
      site: null,
    });
    const pagina = linkDoArquivo(null, { url: 'https://www.leis.test/camara', formato: null, bytes: null });
    expect(pagina).toEqual({ href: 'https://www.leis.test/camara', descricao: null, site: 'leis.test' });
    expect(pagina && complementoDoLink(pagina)).toBe('site externo: leis.test');
    expect(linkDoArquivo(null, { url: null, formato: null, bytes: null })).toBeNull();
  });
});
