import { describe, expect, it } from 'vitest';
import { caminhoDaVariante, caminhoDoArquivo, enderecoDoArquivo, gerarChave, nomeAmigavel, nomeDaVariante } from './nomes';

describe('nomes e caminhos', () => {
  it('a chave tem 22 caracteres de base64url e não se repete', () => {
    const chaves = new Set(Array.from({ length: 50 }, gerarChave));
    expect(chaves.size).toBe(50);
    for (const chave of chaves) expect(chave).toMatch(/^[\w-]{22}$/);
  });

  it('o nome amigável tira acentos e usa a extensão do conteúdo', () => {
    expect(nomeAmigavel('Foto da Sessão (1).JPG', 'jpg')).toBe('foto-da-sessao-1.jpg');
    expect(nomeAmigavel('relatorio.final.v2.pdf', 'pdf')).toBe('relatorio-final-v2.pdf');
    expect(nomeAmigavel('???.png', 'png')).toBe('arquivo.png');
    expect(nomeDaVariante('foto-da-sessao.jpg')).toBe('foto-da-sessao.webp');
  });

  it('organiza por órgão e mês, com as versões reduzidas ao lado', () => {
    const caminho = caminhoDoArquivo('orgao-teste', 'abc', 'jpg', new Date('2026-11-21T12:00:00Z'));
    expect(caminho).toBe('orgao-teste/2026/11/abc.jpg');
    expect(caminhoDaVariante(caminho, 480)).toBe('orgao-teste/2026/11/abc-480.webp');
    expect(() => caminhoDoArquivo('../outro', 'abc', 'jpg')).toThrow();
  });

  it('monta o endereço público na vitrine', () => {
    const arquivo = { chave: 'k1', nome: 'foto.jpg' };
    expect(enderecoDoArquivo(arquivo)).toBe('/arquivos/k1/foto.jpg');
    expect(enderecoDoArquivo(arquivo, 960)).toBe('/arquivos/k1/960/foto.webp');
  });
});
