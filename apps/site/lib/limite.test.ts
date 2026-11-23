import { beforeEach, describe, expect, it } from 'vitest';
import { dentroDoLimite, esquecerUsos, registrarUso } from './limite';

const HORA = 60 * 60 * 1000;

describe('limite de envios', () => {
  beforeEach(() => esquecerUsos());

  it('libera até o limite na janela e volta a liberar quando os usos antigos saem dela', () => {
    const inicio = 1_000_000;
    for (let uso = 0; uso < 3; uso++) {
      expect(dentroDoLimite('ip-1', 3, HORA, inicio + uso)).toBe(true);
      registrarUso('ip-1', HORA, inicio + uso);
    }
    expect(dentroDoLimite('ip-1', 3, HORA, inicio + 10)).toBe(false);
    // Outra chave (outro IP ou outro órgão) tem a sua conta.
    expect(dentroDoLimite('ip-2', 3, HORA, inicio + 10)).toBe(true);
    // Uma hora depois do primeiro uso, ele sai da janela.
    expect(dentroDoLimite('ip-1', 3, HORA, inicio + HORA)).toBe(true);
  });
});
