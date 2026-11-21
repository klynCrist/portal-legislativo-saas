import { describe, expect, it } from 'vitest';
import { inteiroPositivo, textoDoParametro } from './parametros';

describe('parâmetros da URL', () => {
  it('fica com a primeira string', () => {
    expect(textoDoParametro('lei')).toBe('lei');
    expect(textoDoParametro(['a', 'b'])).toBe('a');
    expect(textoDoParametro(undefined)).toBeUndefined();
  });

  it('aceita só inteiros positivos', () => {
    expect(inteiroPositivo('2026')).toBe(2026);
    for (const invalido of ['0', '-1', '1.5', '12a', '', undefined, ['1'], '9999999999']) {
      expect(inteiroPositivo(invalido)).toBeNull();
    }
  });
});
