import { beforeEach, describe, expect, it } from 'vitest';
import { consumirUso, esquecerUsos } from './limite';

const HORA = 60 * 60 * 1000;

describe('limite de envios', () => {
  beforeEach(() => esquecerUsos());

  it('libera até o limite na janela e volta a liberar quando os usos antigos saem dela', () => {
    const inicio = 1_000_000;
    for (let uso = 0; uso < 3; uso++) expect(consumirUso('ip-1', 3, HORA, inicio + uso)).toBe(true);
    expect(consumirUso('ip-1', 3, HORA, inicio + 10)).toBe(false);
    // Outra chave (outro IP ou outro órgão) tem a sua conta.
    expect(consumirUso('ip-2', 3, HORA, inicio + 10)).toBe(true);
    // Uma hora depois do primeiro uso, ele sai da janela.
    expect(consumirUso('ip-1', 3, HORA, inicio + HORA)).toBe(true);
  });

  it('a tentativa recusada não conta: a janela libera no prazo do uso mais antigo', () => {
    const inicio = 1_000_000;
    expect(consumirUso('ip-1', 1, HORA, inicio)).toBe(true);
    for (let tentativa = 1; tentativa <= 5; tentativa++) expect(consumirUso('ip-1', 1, HORA, inicio + tentativa)).toBe(false);
    expect(consumirUso('ip-1', 1, HORA, inicio + HORA)).toBe(true);
  });

  it('envios simultâneos não passam do limite (o uso é registrado antes de qualquer espera)', async () => {
    // Como a action: confere e registra, depois espera o Turnstile e o banco.
    const enviar = async () => {
      if (!consumirUso('ouvidoria:orgao:ip-1', 3, HORA)) return false;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return true;
    };
    const aceitos = (await Promise.all(Array.from({ length: 40 }, enviar))).filter(Boolean);
    expect(aceitos).toHaveLength(3);
  });
});
