import { describe, expect, it } from 'vitest';
import { gerarSlug, SLUG_DE_CONTEUDO } from './slugs';

describe('gerarSlug', () => {
  it('tira acentos e pontuação e separa as palavras com hífen', () => {
    expect(gerarSlug('Sessão aprova o Orçamento de 2026!')).toBe('sessao-aprova-o-orcamento-de-2026');
    expect(gerarSlug('  Câmara — “Ação” & Cidadania  ')).toBe('camara-acao-cidadania');
  });

  it('respeita o tamanho máximo sem terminar em hífen', () => {
    const slug = gerarSlug('palavra '.repeat(30), 20);
    expect(slug.length).toBeLessThanOrEqual(20);
    expect(slug.endsWith('-')).toBe(false);
    expect(SLUG_DE_CONTEUDO.test(slug)).toBe(true);
  });

  it('texto sem letras nem números vira vazio', () => {
    expect(gerarSlug('!!! —')).toBe('');
  });
});
