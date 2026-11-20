import { describe, expect, it } from 'vitest';
import { destinoSeguro } from './destino';

describe('destinoSeguro', () => {
  it('aceita caminhos internos', () => {
    expect(destinoSeguro('/super-admin')).toBe('/super-admin');
    expect(destinoSeguro('/super-admin/orgaos/1?aba=convites')).toBe('/super-admin/orgaos/1?aba=convites');
  });

  it.each([
    undefined,
    '',
    'https://site-falso.test',
    '//site-falso.test',
    '/\\site-falso.test',
    '/\t/site-falso.test',
    '/\n/site-falso.test',
    'javascript:alert(1)',
  ])('recusa destino externo ou malformado: %j', (destino) => {
    expect(destinoSeguro(destino)).toBe('/');
  });

  it('não volta para o próprio login', () => {
    expect(destinoSeguro('/login')).toBe('/');
    expect(destinoSeguro('/login?destino=/x')).toBe('/');
  });
});
