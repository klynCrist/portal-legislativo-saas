import { describe, expect, it } from 'vitest';
import {
  campoDaDataCivil,
  dataCivilDoCampo,
  dataHoraNoFuso,
  deslocamentoDoFuso,
  diaNoFuso,
  diasAte,
  fusoDaUf,
  inicioDoDiaNoFuso,
  instanteNoFuso,
} from './datas';

describe('fuso do órgão', () => {
  it('usa o fuso de cada região', () => {
    expect(fusoDaUf('MT')).toBe('America/Cuiaba');
    expect(fusoDaUf('ac')).toBe('America/Rio_Branco');
    expect(fusoDaUf('SP')).toBe('America/Sao_Paulo');
  });

  it('calcula a diferença para o UTC', () => {
    expect(deslocamentoDoFuso(new Date('2026-11-21T12:00:00Z'), 'America/Cuiaba')).toBe('-04:00');
    expect(deslocamentoDoFuso(new Date('2026-11-21T12:00:00Z'), 'UTC')).toBe('+00:00');
  });

  it('converte a data e hora digitada no painel para o instante certo, e de volta', () => {
    const instante = instanteNoFuso('2026-11-21T14:30', 'America/Cuiaba');
    expect(instante?.toISOString()).toBe('2026-11-21T18:30:00.000Z');
    expect(dataHoraNoFuso(new Date('2026-11-21T18:30:00Z'), 'America/Cuiaba')).toBe('2026-11-21T14:30');
    expect(dataHoraNoFuso(new Date('2026-11-22T03:59:00Z'), 'America/Sao_Paulo')).toBe('2026-11-22T00:59');
  });

  it('recusa texto fora do formato do datetime-local', () => {
    for (const invalido of ['', '2026-11-21', '21/11/2026 14:30', '2026-13-40T99:99']) {
      expect(instanteNoFuso(invalido, 'America/Cuiaba')).toBeNull();
    }
  });
});

describe('datas do painel', () => {
  it('acha o começo do dia no fuso do órgão', () => {
    // 02h de 22/11 em UTC ainda é 21/11 em Cuiabá (UTC-4): o dia começa às 04h UTC de 21/11.
    expect(inicioDoDiaNoFuso(new Date('2026-11-22T02:00:00Z'), 'America/Cuiaba').toISOString()).toBe('2026-11-21T04:00:00.000Z');
  });

  it('lê a data civil do campo de data, à meia-noite UTC, e de volta', () => {
    expect(dataCivilDoCampo('2026-11-21')?.toISOString()).toBe('2026-11-21T00:00:00.000Z');
    expect(campoDaDataCivil(new Date('2026-11-21T00:00:00Z'))).toBe('2026-11-21');
    for (const invalida of ['', '21/11/2026', '2026-02-30', '2026-13-01']) expect(dataCivilDoCampo(invalida)).toBeNull();
  });
});

describe('prazos', () => {
  it('o dia no fuso do órgão, como data civil', () => {
    // 02h de 22/11 em UTC ainda é 21/11 em Cuiabá.
    expect(diaNoFuso(new Date('2026-11-22T02:00:00Z'), 'America/Cuiaba').toISOString()).toBe('2026-11-21T00:00:00.000Z');
    expect(diaNoFuso(new Date('2026-11-22T05:00:00Z'), 'America/Cuiaba').toISOString()).toBe('2026-11-22T00:00:00.000Z');
  });

  it('dias até o prazo: zero no dia, negativo depois', () => {
    const prazo = new Date('2026-12-21T00:00:00Z');
    expect(diasAte(prazo, new Date('2026-11-21T00:00:00Z'))).toBe(30);
    expect(diasAte(prazo, prazo)).toBe(0);
    expect(diasAte(prazo, new Date('2026-12-23T00:00:00Z'))).toBe(-2);
  });
});
