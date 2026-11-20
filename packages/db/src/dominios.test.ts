import { describe, expect, it } from 'vitest';
import { slugDoEnderecoPadrao } from './dominios';

describe('slugDoEnderecoPadrao', () => {
  it('extrai o slug do endereço padrão', () => {
    expect(slugDoEnderecoPadrao('camara-teste.vitrines.test', 'vitrines.test')).toBe('camara-teste');
  });

  it('não trata subdomínios mais profundos como endereço padrão', () => {
    expect(slugDoEnderecoPadrao('www.camara-teste.vitrines.test', 'vitrines.test')).toBeNull();
  });

  it('ignora hosts de outros domínios', () => {
    expect(slugDoEnderecoPadrao('www.camarax.mt.leg.br', 'vitrines.test')).toBeNull();
    expect(slugDoEnderecoPadrao('camara-testevitrines.test', 'vitrines.test')).toBeNull();
  });

  it('sem domínio das vitrines configurado, não há endereço padrão', () => {
    expect(slugDoEnderecoPadrao('camara-teste.vitrines.test', undefined)).toBeNull();
  });
});
