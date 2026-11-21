import { describe, expect, it } from 'vitest';
import { enderecoWebValido, normalizarCnpj, slugValido } from './validacao';

describe('normalizarCnpj', () => {
  it('aceita CNPJ numérico válido, com ou sem pontuação', () => {
    expect(normalizarCnpj('11.222.333/0001-81')).toBe('11.222.333/0001-81');
    expect(normalizarCnpj('11222333000181')).toBe('11.222.333/0001-81');
  });

  it('aceita o CNPJ alfanumérico (formato de 2026)', () => {
    expect(normalizarCnpj('12.ABC.345/01DE-35')).toBe('12.ABC.345/01DE-35');
    expect(normalizarCnpj('12abc34501de35')).toBe('12.ABC.345/01DE-35');
  });

  it.each(['11.222.333/0001-82', '00.000.000/0000-00', '11111111111111', '123', '12.ABC.345/01DE-3X'])(
    'recusa CNPJ inválido: %s',
    (cnpj) => {
      expect(normalizarCnpj(cnpj)).toBeNull();
    },
  );
});

describe('slugValido', () => {
  it('aceita rótulos DNS em minúsculas', () => {
    expect(slugValido('camara-cuiaba')).toBe(true);
    expect(slugValido('cm123')).toBe(true);
  });

  it.each(['Camara', '-camara', 'camara-', 'camara_cuiaba', 'a'.repeat(64), 'www', 'painel'])(
    'recusa %s',
    (slug) => {
      expect(slugValido(slug)).toBe(false);
    },
  );
});

describe('enderecoWebValido', () => {
  it('aceita endereço completo de página pública', () => {
    expect(enderecoWebValido('https://www.camara.test/leis?ano=2026')).toBe(true);
    expect(enderecoWebValido('http://sistema-antigo.test/lei.pdf')).toBe(true);
  });

  it('recusa o resto, e http quando só vale https', () => {
    for (const invalido of ['camara.test', 'ftp://camara.test', 'javascript:alert(1)', 'https://localhost/x', 'https://u:s@camara.test']) {
      expect(enderecoWebValido(invalido)).toBe(false);
    }
    expect(enderecoWebValido('http://youtube.test/ao-vivo', true)).toBe(false);
  });
});
