import { describe, expect, it } from 'vitest';
import { ENDERECOS_RESERVADOS, problemaDoEnderecoDaPagina } from './rotulos';

describe('endereço de página própria (Fase 8a)', () => {
  it('aceita minúsculas, números e hífens entre as palavras', () => {
    expect(problemaDoEnderecoDaPagina('historia-da-camara')).toBeNull();
    expect(problemaDoEnderecoDaPagina('carta-de-servicos')).toBeNull();
    expect(problemaDoEnderecoDaPagina('regimento-interno-2025')).toBeNull();
  });

  it('recusa vazio, longo demais e fora do formato', () => {
    expect(problemaDoEnderecoDaPagina('')).toMatch(/Escreva/);
    expect(problemaDoEnderecoDaPagina('a'.repeat(61))).toMatch(/até 60/);
    for (const errado of ['História', 'historia da camara', '-historia', 'historia-', 'historia--camara', 'historia/camara', 'Historia']) {
      expect(problemaDoEnderecoDaPagina(errado), errado).toMatch(/minúsculas/);
    }
  });

  it('recusa o endereço de página pronta e o da inicial', () => {
    for (const reservado of ['inicio', 'noticias', 'e-sic', 'mapa-do-site', 'admin', 'sessoes']) {
      expect(ENDERECOS_RESERVADOS.has(reservado)).toBe(true);
      expect(problemaDoEnderecoDaPagina(reservado), reservado).toMatch(/página do portal/);
    }
  });
});
