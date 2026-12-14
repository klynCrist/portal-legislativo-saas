/**
 * P12 da revisão de 2026-12-14: o que passa pelo Better Auth (login, 2FA, cadastro e convite)
 * fica no registro de acessos, e o convite aceito também no histórico do órgão.
 */
import { criarConvite, implantarOrgao, listarAcessos, listarHistorico, obterPrisma, obterPrismaPlataforma } from '@portal/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarAuth, criarSuperAdmin } from '../src';
import { codigoTotp, cookiesDe, segredoDaUri } from './apoio';

const auth = criarAuth();
const ORGAO = 'orgao-acessos-teste';
const SENHA = 'senha-de-teste-123';
const PESSOA = 'pessoa@acessos.test';
const IP = '203.0.113.5';

/** Cabeçalhos como chegam pela Cloudflare, com os cookies da sessão (se houver). */
function doNavegador(cookies?: Headers): Headers {
  const headers = new Headers(cookies);
  headers.set('cf-connecting-ip', IP);
  headers.set('user-agent', 'Navegador de teste');
  return headers;
}

/** Eventos registrados para o e-mail, do mais antigo ao mais novo. */
async function eventos(email: string): Promise<string[]> {
  const linhas = await obterPrismaPlataforma().registroDeAcesso.findMany({ where: { email }, orderBy: { criadoEm: 'asc' } });
  return linhas.map((linha) => linha.evento);
}

async function ultimo(email: string) {
  return obterPrismaPlataforma().registroDeAcesso.findFirst({ where: { email }, orderBy: { criadoEm: 'desc' } });
}

async function entrar(senha = SENHA) {
  const { headers, response } = await auth.api.signInEmail({ body: { email: PESSOA, password: senha }, headers: doNavegador(), returnHeaders: true });
  return { resposta: response, cookies: cookiesDe(headers) };
}

let pessoaId = '';
let segredo = '';
let codigosDeRecuperacao: string[] = [];

beforeAll(async () => {
  await implantarOrgao(obterPrismaPlataforma(), {
    id: ORGAO,
    nome: 'Câmara Acessos',
    slug: 'camara-acessos',
    cnpj: '00.000.000/0000-45',
    uf: 'MT',
    municipio: 'Acessos',
  });
  const equipe = await criarSuperAdmin(auth, { email: 'equipe@acessos.test', nome: 'Equipe', senha: SENHA });
  await criarConvite(obterPrismaPlataforma(), { orgaoId: ORGAO, email: PESSOA, papel: 'admin', convidadoPorId: equipe });
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('registro de acessos', () => {
  it('cadastro pelo convite e aceite: na conta e no histórico do órgão', async () => {
    const { headers } = await auth.api.signUpEmail({ body: { email: PESSOA, password: SENHA, name: 'Pessoa' }, headers: doNavegador(), returnHeaders: true });
    const sessao = cookiesDe(headers);
    const convite = await obterPrisma().invitation.findFirst({ where: { email: PESSOA, status: 'pending' } });
    await auth.api.acceptInvitation({ body: { invitationId: convite?.id ?? '' }, headers: doNavegador(sessao) });

    expect(await eventos(PESSOA)).toEqual(['cadastro', 'convite_aceito']);
    const aceite = await ultimo(PESSOA);
    pessoaId = aceite?.usuarioId ?? '';
    expect(aceite).toMatchObject({ orgaoId: ORGAO, ip: IP, navegador: 'Navegador de teste' });
    expect(pessoaId).not.toBe('');

    const historico = await listarHistorico(ORGAO);
    expect(historico.itens[0]).toMatchObject({
      acao: 'membro.entrou',
      usuarioEmail: PESSOA,
      resumo: 'Aceitou o convite e entrou na equipe como administrador',
    });
  });

  it('login, senha errada e e-mail sem conta', async () => {
    await entrar();
    await expect(entrar('senha-errada-000')).rejects.toThrow();
    await expect(
      auth.api.signInEmail({ body: { email: 'ninguem@acessos.test', password: SENHA }, headers: doNavegador() }),
    ).rejects.toThrow();

    expect((await eventos(PESSOA)).slice(-2)).toEqual(['login', 'login_recusado']);
    expect(await ultimo(PESSOA)).toMatchObject({ usuarioId: pessoaId, ip: IP });
    // Sem conta: fica o e-mail digitado, sem usuário.
    expect(await ultimo('ninguem@acessos.test')).toMatchObject({ evento: 'login_recusado', usuarioId: null });
  });

  it('ativar o 2FA e gerar códigos de recuperação (sem contar como login)', async () => {
    const { cookies } = await entrar();
    const ativacao = await auth.api.enableTwoFactor({ body: { password: SENHA }, headers: doNavegador(cookies) });
    if (ativacao.method !== 'totp') throw new Error('Esperava a ativação por aplicativo (TOTP).');
    segredo = segredoDaUri(ativacao.totpURI);
    const { headers } = await auth.api.verifyTOTP({ body: { code: codigoTotp(segredo) }, headers: doNavegador(cookies), returnHeaders: true });
    const gerados = await auth.api.generateBackupCodes({ body: { password: SENHA }, headers: doNavegador(cookiesDe(headers)) });
    codigosDeRecuperacao = gerados.backupCodes;

    expect((await eventos(PESSOA)).slice(-3)).toEqual(['login', 'segundo_fator_ativado', 'codigos_de_recuperacao_gerados']);
  });

  it('com 2FA: senha certa sem código, código errado (com a conta) e login completo', async () => {
    const primeira = await entrar();
    expect(primeira.resposta).toMatchObject({ twoFactorRedirect: true });
    const errado = codigoTotp(segredo) === '000000' ? '111111' : '000000';
    await expect(auth.api.verifyTOTP({ body: { code: errado }, headers: doNavegador(primeira.cookies) })).rejects.toThrow();

    const segunda = await entrar();
    await auth.api.verifyTOTP({ body: { code: codigoTotp(segredo, Date.now() + 30_000) }, headers: doNavegador(segunda.cookies) });

    expect((await eventos(PESSOA)).slice(-4)).toEqual(['senha_aceita', 'segundo_fator_recusado', 'senha_aceita', 'login']);
    const recusado = await obterPrismaPlataforma().registroDeAcesso.findFirst({
      where: { email: PESSOA, evento: 'segundo_fator_recusado' },
    });
    expect(recusado).toMatchObject({ usuarioId: pessoaId, ip: IP });
  });

  it('entrar com código de recuperação e desativar o 2FA', async () => {
    const { cookies } = await entrar();
    const { headers } = await auth.api.verifyBackupCode({
      body: { code: codigosDeRecuperacao[0] ?? '' },
      headers: doNavegador(cookies),
      returnHeaders: true,
    });
    await auth.api.disableTwoFactor({ body: { password: SENHA }, headers: doNavegador(cookiesDe(headers)) });
    expect((await eventos(PESSOA)).slice(-3)).toEqual(['senha_aceita', 'login', 'segundo_fator_desativado']);
  });

  it('convite recusado', async () => {
    const OUTRA = 'outra@acessos.test';
    const equipe = await obterPrismaPlataforma().user.findFirstOrThrow({ where: { email: 'equipe@acessos.test' } });
    const convite = await criarConvite(obterPrismaPlataforma(), { orgaoId: ORGAO, email: OUTRA, papel: 'member', convidadoPorId: equipe.id });
    const { headers } = await auth.api.signUpEmail({ body: { email: OUTRA, password: SENHA, name: 'Outra' }, headers: doNavegador(), returnHeaders: true });
    await auth.api.rejectInvitation({ body: { invitationId: convite.id }, headers: doNavegador(cookiesDe(headers)) });
    expect(await eventos(OUTRA)).toEqual(['cadastro', 'convite_recusado']);
    expect(await ultimo(OUTRA)).toMatchObject({ orgaoId: ORGAO });

    // A tela do Super Admin: filtro por parte do e-mail, mais recente primeiro, com o nome do órgão.
    const lista = await listarAcessos({ email: 'OUTRA@' });
    expect(lista.itens.map((item) => [item.evento, item.orgaoNome])).toEqual([
      ['convite_recusado', 'Câmara Acessos'],
      ['cadastro', null],
    ]);
  });

  it('pela rota HTTP também, com o IP da Cloudflare', async () => {
    const resposta = await auth.handler(
      new Request('http://localhost:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.7' },
        body: JSON.stringify({ email: PESSOA, password: 'senha-errada-000' }),
      }),
    );
    expect(resposta.status).toBe(401);
    expect(await ultimo(PESSOA)).toMatchObject({ evento: 'login_recusado', ip: '198.51.100.7' });
  });
});
