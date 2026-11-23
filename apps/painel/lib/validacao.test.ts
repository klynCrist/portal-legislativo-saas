import { describe, expect, it } from 'vitest';
import { emailValido, enderecoWebValido, normalizarCnpj, slugValido, telefoneValido } from './validacao';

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

describe('emailValido', () => {
  it('aceita e-mail comum e recusa o resto', () => {
    expect(emailValido('contato@camara.test')).toBe(true);
    for (const invalido of ['contato', 'contato@', '@camara.test', 'contato@camara', 'a b@camara.test']) {
      expect(emailValido(invalido)).toBe(false);
    }
  });
});

describe('telefoneValido', () => {
  it('aceita fixo, celular e 0800 com DDD, com ou sem pontuação', () => {
    for (const valido of ['(65) 3000-0001', '65 99999-0001', '6530000001', '0800 123 4567', '(65) 3000.0001']) {
      expect(telefoneValido(valido)).toBe(true);
    }
  });

  it('recusa sem DDD, com ramal ou com +55 (o link tel: da vitrine já põe o +55)', () => {
    for (const invalido of ['3000-0001', '(65) 3000-0001 ramal 2', '+55 65 3000-0001', '(65) 3000-00011234']) {
      expect(telefoneValido(invalido)).toBe(false);
    }
  });
});
