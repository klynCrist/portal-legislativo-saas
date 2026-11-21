import { describe, expect, it } from 'vitest';
import { redesDoOrgao } from './redes';
import { digitosDoTelefone, paragrafos } from './texto';

describe('paragrafos', () => {
  it('separa por linha em branco e junta as quebras simples', () => {
    expect(paragrafos('Primeiro\nparágrafo.\n\n  Segundo.  \n\n\n')).toEqual(['Primeiro parágrafo.', 'Segundo.']);
  });

  it('texto vazio não tem parágrafos', () => {
    expect(paragrafos(null)).toEqual([]);
    expect(paragrafos('   ')).toEqual([]);
  });
});

describe('digitosDoTelefone', () => {
  it('deixa só os números', () => {
    expect(digitosDoTelefone('(65) 3000-0001')).toBe('6530000001');
  });
});

describe('redesDoOrgao', () => {
  it('mantém só endereços https das redes conhecidas', () => {
    expect(
      redesDoOrgao({
        instagram: 'https://instagram.com/camara',
        facebook: 'http://facebook.com/camara',
        youtube: 'javascript:alert(1)',
        tiktok: 'https://tiktok.com/@camara',
      }),
    ).toEqual([{ nome: 'Instagram', url: 'https://instagram.com/camara' }]);
  });

  it('ignora valores que não são objeto', () => {
    expect(redesDoOrgao(null)).toEqual([]);
    expect(redesDoOrgao(['https://x.com'])).toEqual([]);
    expect(redesDoOrgao('https://x.com')).toEqual([]);
  });
});
