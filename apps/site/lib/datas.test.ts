import { describe, expect, it } from 'vitest';
import { comOrdinalNoDiaPrimeiro, dataCivil, dataCivilPorExtenso, dataPorExtenso, fusoDaUf } from './datas';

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

describe('dataCivil', () => {
  it('não volta um dia em fuso nenhum: a data civil é formatada em UTC', () => {
    const dataDoDocumento = new Date('2025-12-18');
    expect(dataCivil(dataDoDocumento)).toBe('18/12/2025');
    expect(dataCivilPorExtenso(dataDoDocumento)).toBe('18 de dezembro de 2025');
  });
});

describe('comOrdinalNoDiaPrimeiro', () => {
  it('escreve 1º no primeiro dia do mês e deixa os outros dias como estão', () => {
    expect(dataPorExtenso(new Date('2026-12-01T15:00:00Z'), 'MT')).toBe('1º de dezembro de 2026');
    expect(dataCivilPorExtenso(new Date('2026-12-21'))).toBe('21 de dezembro de 2026');
    expect(comOrdinalNoDiaPrimeiro('de 30 de novembro a 1 de dezembro de 2026')).toBe('de 30 de novembro a 1º de dezembro de 2026');
    expect(comOrdinalNoDiaPrimeiro('11 de maio')).toBe('11 de maio');
  });
});
