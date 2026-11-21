import { describe, expect, it } from 'vitest';
import { termosDeBusca } from './termos-de-busca';

describe('termosDeBusca', () => {
  it('separa as palavras, em minúsculas, e deixa os acentos para o banco', () => {
    expect(termosDeBusca('  Sessão   ORDINÁRIA ')).toEqual(['sessão', 'ordinária']);
  });

  it('tira o ponto dos milhares e mantém número/ano junto', () => {
    expect(termosDeBusca('Lei nº 4.520/2025')).toEqual(['lei', '4520/2025']);
  });

  it('ignora palavras que não ajudam a achar nada', () => {
    expect(termosDeBusca('a lei de diretrizes do município')).toEqual(['lei', 'diretrizes', 'município']);
    expect(termosDeBusca('de da do')).toEqual([]);
  });

  it('não deixa passar curingas do LIKE nem pontuação', () => {
    expect(termosDeBusca("100% _x_ 'ou' 1=1--")).toEqual(['100', 'ou', '1']);
  });

  it('aceita número de um dígito, mas não letra solta', () => {
    expect(termosDeBusca('lei 5 x')).toEqual(['lei', '5']);
  });

  it('remove repetidos e limita a quantidade de termos', () => {
    expect(termosDeBusca('teste TESTE teste')).toEqual(['teste']);
    expect(termosDeBusca('um1 dois tres quatro cinco seis sete oito')).toHaveLength(6);
  });

  it('busca vazia não tem termos', () => {
    expect(termosDeBusca('')).toEqual([]);
    expect(termosDeBusca(null)).toEqual([]);
    expect(termosDeBusca('   ')).toEqual([]);
  });
});
