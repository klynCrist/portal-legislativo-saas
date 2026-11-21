import { describe, expect, it } from 'vitest';
import { dataPorExtenso, fusoDaUf } from './datas';

describe('fusoDaUf', () => {
  it('usa o fuso de cada região', () => {
    expect(fusoDaUf('MT')).toBe('America/Cuiaba');
    expect(fusoDaUf('ac')).toBe('America/Rio_Branco');
    expect(fusoDaUf('SP')).toBe('America/Sao_Paulo');
  });
});

describe('dataPorExtenso', () => {
  it('escreve a data no fuso do órgão', () => {
    // 21/11 às 02h30 UTC: ainda é dia 20 em Cuiabá (UTC-4) e em São Paulo (UTC-3).
    const instante = new Date('2026-11-21T02:30:00Z');
    expect(dataPorExtenso(instante, 'MT')).toBe('20 de novembro de 2026');
    expect(dataPorExtenso(instante, 'SP')).toBe('20 de novembro de 2026');
    // 21/11 às 03h30 UTC: já é dia 21 em São Paulo, mas ainda 20 em Cuiabá.
    const depois = new Date('2026-11-21T03:30:00Z');
    expect(dataPorExtenso(depois, 'SP')).toBe('21 de novembro de 2026');
    expect(dataPorExtenso(depois, 'MT')).toBe('20 de novembro de 2026');
  });
});
