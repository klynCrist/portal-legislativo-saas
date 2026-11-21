import { describe, expect, it } from 'vitest';
import { dataHoraNoFuso, deslocamentoDoFuso, fusoDaUf, instanteNoFuso } from './datas';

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
