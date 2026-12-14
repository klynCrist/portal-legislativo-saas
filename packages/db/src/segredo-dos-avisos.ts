/**
 * A chave de consulta na fila de e-mails (P10 da revisão de 2026-12-14). A vitrine grava o
 * aviso de recebimento com a chave para a confirmação ir por e-mail, e ela ficava em texto
 * puro até o envio (até 3 dias, e em todo dump do banco tirado nesse meio-tempo). Agora a
 * vitrine cifra com a chave PÚBLICA (`AVISOS_CHAVE_PUBLICA`) e só o painel, que envia, abre
 * com a PRIVADA (`AVISOS_CHAVE_PRIVADA`): nem um dump nem a vitrine comprometida leem a chave.
 *
 * Sem a chave pública (ou com ela errada), a vitrine não guarda nada: a confirmação sai sem a
 * chave e pede a que apareceu na tela. Nunca em texto puro (o banco confere o prefixo).
 */
import { constants, createPrivateKey, createPublicKey, type KeyObject, privateDecrypt, publicEncrypt } from 'node:crypto';

const PREFIXO = 'v1:';
const OAEP = { padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' } as const;

/** As chaves vêm em base64 do DER (SPKI a pública, PKCS#8 a privada), numa linha só do .env. */
const lidas = new Map<string, KeyObject | null>();

function lerChave(texto: string | undefined, tipo: 'publica' | 'privada'): KeyObject | null {
  const valor = texto?.trim();
  if (!valor) return null;
  const chave = `${tipo}:${valor}`;
  if (!lidas.has(chave)) {
    try {
      const der = Buffer.from(valor, 'base64');
      lidas.set(
        chave,
        tipo === 'publica'
          ? createPublicKey({ key: der, format: 'der', type: 'spki' })
          : createPrivateKey({ key: der, format: 'der', type: 'pkcs8' }),
      );
    } catch (erro) {
      // Configuração errada não derruba a Ouvidoria nem o envio: a chave só não vai no e-mail.
      console.error(`[avisos] AVISOS_CHAVE_${tipo === 'publica' ? 'PUBLICA' : 'PRIVADA'} inválida`, erro);
      lidas.set(chave, null);
    }
  }
  return lidas.get(chave) ?? null;
}

/** Na vitrine: a chave de consulta cifrada para a fila, ou `null` (sem chave pública). */
export function cifrarSegredo(segredo: string, ambiente: NodeJS.ProcessEnv = process.env): string | null {
  const publica = lerChave(ambiente.AVISOS_CHAVE_PUBLICA, 'publica');
  if (!publica) return null;
  return PREFIXO + publicEncrypt({ key: publica, ...OAEP }, Buffer.from(segredo, 'utf8')).toString('base64');
}

/** No painel, na hora do envio: a chave aberta, ou `null` (sem chave, ou cifrada com outra). */
export function abrirSegredo(guardado: string | null, ambiente: NodeJS.ProcessEnv = process.env): string | null {
  if (!guardado?.startsWith(PREFIXO)) return null;
  const privada = lerChave(ambiente.AVISOS_CHAVE_PRIVADA, 'privada');
  if (!privada) return null;
  try {
    return privateDecrypt({ key: privada, ...OAEP }, Buffer.from(guardado.slice(PREFIXO.length), 'base64')).toString('utf8');
  } catch {
    return null;
  }
}
