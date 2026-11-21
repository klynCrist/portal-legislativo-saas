import { describe, expect, it } from 'vitest';
import { enderecoDaPagina, paginasVisiveis } from './paginacao';

describe('paginação', () => {
  it('mostra a primeira, a última e as vizinhas da atual', () => {
    expect(paginasVisiveis(1, 1)).toEqual([1]);
    expect(paginasVisiveis(1, 5)).toEqual([1, 2, null, 5]);
    expect(paginasVisiveis(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(paginasVisiveis(4, 10)).toEqual([1, 2, 3, 4, 5, null, 10]);
    expect(paginasVisiveis(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(paginasVisiveis(10, 10)).toEqual([1, null, 9, 10]);
  });

  it('mantém os filtros no endereço e deixa a página 1 sem número', () => {
    expect(enderecoDaPagina('/documentos', 1, { tipo: 'lei', ano: undefined, q: '' })).toBe('/documentos?tipo=lei');
    expect(enderecoDaPagina('/documentos', 3, { q: 'saúde' })).toBe('/documentos?q=sa%C3%BAde&pagina=3');
    expect(enderecoDaPagina('/noticias', 1)).toBe('/noticias');
  });
});
