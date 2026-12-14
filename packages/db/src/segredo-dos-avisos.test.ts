import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abrirSegredo, cifrarSegredo } from './segredo-dos-avisos';

function par() {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    AVISOS_CHAVE_PUBLICA: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    AVISOS_CHAVE_PRIVADA: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
  };
}

const CHAVE = 'Ab3_kZ9-qWx7LmN2pQr5StUv8YzC1dEf';
const AMBIENTE = par();

afterEach(() => vi.restoreAllMocks());

describe('chave de consulta na fila de avisos', () => {
  it('a vitrine cifra com a pública e o painel abre com a privada', () => {
    const guardada = cifrarSegredo(CHAVE, { AVISOS_CHAVE_PUBLICA: AMBIENTE.AVISOS_CHAVE_PUBLICA });
    expect(guardada).toMatch(/^v1:[A-Za-z0-9+/]+=*$/);
    expect(guardada).not.toContain(CHAVE);
    expect(abrirSegredo(guardada, { AVISOS_CHAVE_PRIVADA: AMBIENTE.AVISOS_CHAVE_PRIVADA })).toBe(CHAVE);
    // Cada cifra sai diferente (OAEP): o texto guardado não revela chaves iguais.
    expect(cifrarSegredo(CHAVE, AMBIENTE)).not.toBe(guardada);
  });

  it('sem a chave pública, nada é guardado (nunca em texto puro)', () => {
    expect(cifrarSegredo(CHAVE, {})).toBeNull();
  });

  it('sem a privada, com a de outro par ou com texto sem prefixo, não abre', () => {
    const guardada = cifrarSegredo(CHAVE, AMBIENTE);
    expect(abrirSegredo(guardada, {})).toBeNull();
    expect(abrirSegredo(guardada, { AVISOS_CHAVE_PRIVADA: par().AVISOS_CHAVE_PRIVADA })).toBeNull();
    expect(abrirSegredo(CHAVE, AMBIENTE)).toBeNull();
    expect(abrirSegredo(null, AMBIENTE)).toBeNull();
  });

  it('chave mal configurada não derruba o envio do cidadão: só não guarda', () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(cifrarSegredo(CHAVE, { AVISOS_CHAVE_PUBLICA: 'isto-nao-e-uma-chave' })).toBeNull();
    expect(erro).toHaveBeenCalled();
  });
});
