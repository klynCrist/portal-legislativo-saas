import { describe, expect, it } from 'vitest';
import { chaveTemFormato, formatarProtocolo, gerarChaveDeConsulta, hashDaChave, lerProtocolo, somarDias } from './atendimento';

describe('protocolo do atendimento', () => {
  it('formata com seis dígitos e lê de volta, tolerando espaços e minúsculas', () => {
    expect(formatarProtocolo(2026, 42, 'OUV')).toBe('OUV-2026-000042');
    expect(formatarProtocolo(2026, 7, 'SIC')).toBe('SIC-2026-000007');
    expect(lerProtocolo('OUV-2026-000042', 'OUV')).toEqual({ ano: 2026, numero: 42 });
    expect(lerProtocolo(' sic-2026-7 ', 'SIC')).toEqual({ ano: 2026, numero: 7 });
  });

  it('recusa o que não é protocolo do canal', () => {
    for (const invalido of ['', '2026-42', 'OUV-26-42', 'OUV-2026-0', 'OUV-2026-1234567', 'SIC-2026-000001']) {
      expect(lerProtocolo(invalido, 'OUV')).toBeNull();
    }
    expect(lerProtocolo('OUV-2026-000001', 'SIC')).toBeNull();
  });
});

describe('chave de consulta', () => {
  it('32 caracteres de base64url, diferente a cada vez', () => {
    const chave = gerarChaveDeConsulta();
    expect(chave).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(chaveTemFormato(chave)).toBe(true);
    expect(chaveTemFormato('curta')).toBe(false);
    expect(gerarChaveDeConsulta()).not.toBe(chave);
  });

  it('o hash é o SHA-256 em hex, igual para a chave com espaços em volta', () => {
    expect(hashDaChave('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(hashDaChave(' abc ')).toBe(hashDaChave('abc'));
  });
});

describe('prazo', () => {
  it('soma dias corridos à data civil, virando o mês e o ano', () => {
    expect(somarDias(new Date('2026-11-21T00:00:00Z'), 30).toISOString()).toBe('2026-12-21T00:00:00.000Z');
    expect(somarDias(new Date('2026-12-15T00:00:00Z'), 30).toISOString()).toBe('2027-01-14T00:00:00.000Z');
  });
});
