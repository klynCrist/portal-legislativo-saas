import { createHmac } from 'node:crypto';

/** Transforma os Set-Cookie de uma resposta no header Cookie da próxima requisição. */
export function cookiesDe(headers: Headers): Headers {
  return new Headers({ cookie: headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') });
}

const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function decodificarBase32(texto: string): Buffer {
  let bits = '';
  for (const caractere of texto.replace(/=+$/, '').toUpperCase()) {
    const valor = ALFABETO_BASE32.indexOf(caractere);
    if (valor < 0) throw new Error(`Caractere base32 inválido: ${caractere}`);
    bits += valor.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

/** Código TOTP (RFC 6238: SHA-1, 30 s, 6 dígitos), o mesmo que o aplicativo autenticador mostraria. */
export function codigoTotp(segredoBase32: string, instante = Date.now()): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(instante / 1000 / 30)));
  const hmac = createHmac('sha1', decodificarBase32(segredoBase32)).update(contador).digest();
  const deslocamento = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binario =
    (((hmac[deslocamento] ?? 0) & 0x7f) << 24) |
    ((hmac[deslocamento + 1] ?? 0) << 16) |
    ((hmac[deslocamento + 2] ?? 0) << 8) |
    (hmac[deslocamento + 3] ?? 0);
  return String(binario % 1_000_000).padStart(6, '0');
}

/** Segredo base32 de uma URI `otpauth://` (o conteúdo do QR code). */
export function segredoDaUri(uri: string): string {
  return new URL(uri).searchParams.get('secret') ?? '';
}
