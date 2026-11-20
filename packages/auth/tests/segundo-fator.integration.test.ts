import { obterPrisma, obterPrismaPlataforma } from '@portal/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarAuth, criarSuperAdmin } from '../src';
import { codigoTotp, cookiesDe, segredoDaUri } from './apoio';

const auth = criarAuth();
const EMAIL = 'dois-fatores@wws.test';
const SENHA = 'senha-de-teste-123';

let segredo = '';
let codigosDeRecuperacao: string[] = [];

/** Primeira etapa do login (senha). Devolve a resposta e os cookies para a etapa do código. */
async function entrarComSenha() {
  const { headers, response } = await auth.api.signInEmail({
    body: { email: EMAIL, password: SENHA },
    returnHeaders: true,
  });
  return { resposta: response, cookies: cookiesDe(headers) };
}

beforeAll(async () => {
  await criarSuperAdmin(auth, { email: EMAIL, nome: 'Dois Fatores', senha: SENHA });
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('verificação em duas etapas', () => {
  it('ativar pede a senha e só liga depois do primeiro código do aplicativo', async () => {
    const { cookies: sessao } = await entrarComSenha();
    const ativacao = await auth.api.enableTwoFactor({
      body: { password: SENHA },
      headers: sessao,
    });
    if (ativacao.method !== 'totp') throw new Error('Esperava a ativação por aplicativo (TOTP).');
    const { totpURI, backupCodes } = ativacao;
    segredo = segredoDaUri(totpURI);
    codigosDeRecuperacao = backupCodes;
    expect(totpURI).toMatch(/^otpauth:\/\/totp\//);
    expect(backupCodes).toHaveLength(10);

    const antes = await obterPrisma().user.findUnique({ where: { email: EMAIL } });
    expect(antes?.twoFactorEnabled).toBe(false);

    await auth.api.verifyTOTP({ body: { code: codigoTotp(segredo) }, headers: sessao });

    const depois = await obterPrisma().user.findUnique({ where: { email: EMAIL } });
    expect(depois?.twoFactorEnabled).toBe(true);
  });

  it('com 2FA ligado, a senha sozinha não abre sessão', async () => {
    const { resposta, cookies } = await entrarComSenha();
    expect(resposta).toMatchObject({ twoFactorRedirect: true });
    expect(await auth.api.getSession({ headers: cookies })).toBeNull();
  });

  it('o código do aplicativo completa o login', async () => {
    const { cookies } = await entrarComSenha();
    const { headers } = await auth.api.verifyTOTP({
      body: { code: codigoTotp(segredo, Date.now() + 30_000) },
      headers: cookies,
      returnHeaders: true,
    });
    const sessao = await auth.api.getSession({ headers: cookiesDe(headers) });
    expect(sessao?.user.email).toBe(EMAIL);
  });

  it('código errado é recusado', async () => {
    const { cookies } = await entrarComSenha();
    const errado = codigoTotp(segredo) === '000000' ? '111111' : '000000';
    await expect(auth.api.verifyTOTP({ body: { code: errado }, headers: cookies })).rejects.toThrow();
  });

  it('código de recuperação entra uma vez só', async () => {
    const codigo = codigosDeRecuperacao[0] ?? '';

    const primeira = await entrarComSenha();
    const { headers } = await auth.api.verifyBackupCode({
      body: { code: codigo },
      headers: primeira.cookies,
      returnHeaders: true,
    });
    expect(await auth.api.getSession({ headers: cookiesDe(headers) })).not.toBeNull();

    const segunda = await entrarComSenha();
    await expect(
      auth.api.verifyBackupCode({ body: { code: codigo }, headers: segunda.cookies }),
    ).rejects.toThrow();
  });
});
