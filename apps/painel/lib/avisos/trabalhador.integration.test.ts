/**
 * Fase 5c: uma rodada do envio, com o banco de verdade e um transporte de mentira. O
 * cidadão recebe a confirmação com a chave; quem atende, o aviso sem dados pessoais;
 * depois do envio, a chave sai da fila. Falha de envio agenda nova tentativa.
 */
import { implantarOrgao, obterPrisma, obterPrismaPlataforma, registrarManifestacao, registrarSolicitacao } from '@portal/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { URLS_TESTE } from '../../../../packages/db/tests/ambiente';
import { esquecerAlertasConferidos, processarAvisos } from './trabalhador';
import type { MensagemDeAviso, Transporte } from './transporte';

const ORGAO = 'orgao-envio-a';

const comoVitrine = () => {
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
};
const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

function transporteDeTeste(falhar = false): Transporte & { enviadas: MensagemDeAviso[] } {
  const enviadas: MensagemDeAviso[] = [];
  return {
    enviadas,
    async enviar(mensagem) {
      if (falhar) throw new Error('Conexão recusada pelo servidor SMTP');
      enviadas.push(mensagem);
      return { aceitos: mensagem.para.length, recusados: 0 };
    },
  };
}

/** Só as mensagens deste órgão (a rodada passa por todos os órgãos do banco de teste). */
const doOrgao = (mensagens: MensagemDeAviso[]) => mensagens.filter((m) => m.nomeDoRemetente === 'Câmara Municipal de Envio');

beforeAll(async () => {
  process.env.URL_DA_VITRINE = 'https://{slug}.vitrines.test';
  const p = obterPrismaPlataforma();
  await implantarOrgao(p, { id: ORGAO, nome: 'Câmara Municipal de Envio', slug: ORGAO, cnpj: '00.000.000/0000-85', uf: 'MT', municipio: 'Envio' });
  await p.orgaoConfig.update({ where: { orgaoId: ORGAO }, data: { email: 'contato@envio.test', encarregadoEmail: 'dpo@envio.test' } });
  await p.user.create({ data: { id: 'envio-admin', name: 'Ana Admin', email: 'ana@envio.test' } });
  await p.member.create({ data: { id: 'envio-membro', organizationId: ORGAO, userId: 'envio-admin', role: 'admin', createdAt: new Date() } });
});

afterAll(async () => {
  comoPainel();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('rodada de envio', () => {
  it('falha do SMTP agenda nova tentativa e guarda o erro', async () => {
    comoVitrine();
    await registrarManifestacao(
      ORGAO,
      {
        tipo: 'SUGESTAO',
        anonima: false,
        nome: 'Carla Cidadã',
        email: 'carla@cidada.test',
        telefone: null,
        assunto: 'Horário da biblioteca',
        mensagem: 'Sugiro abrir a biblioteca da Câmara aos sábados.',
        ip: null,
      },
      new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`),
    );
    comoPainel();
    esquecerAlertasConferidos();
    const falha = transporteDeTeste(true);
    const resumo = await processarAvisos({ transporte: falha });
    expect(resumo.falhas).toBeGreaterThanOrEqual(2);
    const fila = await obterPrismaPlataforma().avisoEmail.findMany({ where: { orgaoId: ORGAO } });
    expect(fila).toHaveLength(2);
    expect(fila.every((aviso) => aviso.ultimoErro === 'Conexão recusada pelo servidor SMTP' && !aviso.enviadoEm)).toBe(true);
  });

  it('na próxima rodada: confirmação com a chave ao cidadão e aviso sem dados pessoais a quem atende', async () => {
    comoPainel();
    const transporte = transporteDeTeste();
    // Depois da espera da primeira falha (1 minuto).
    await processarAvisos({ transporte, agora: new Date(Date.now() + 2 * 60_000) });
    const mensagens = doOrgao(transporte.enviadas);
    expect(mensagens).toHaveLength(2);

    const confirmacao = mensagens.find((m) => m.para.includes('carla@cidada.test'));
    const chave = (await obterPrismaPlataforma().avisoEmail.findMany({ where: { orgaoId: ORGAO } })).find((a) => a.segredo);
    expect(chave).toBeUndefined(); // a chave já saiu da fila
    expect(confirmacao?.assunto).toMatch(/^Manifestação recebida: OUV-\d{4}-\d{6}$/);
    expect(confirmacao?.texto).toMatch(/Chave de consulta: [A-Za-z0-9_-]{32}/);
    expect(confirmacao?.texto).toContain(`https://${ORGAO}.vitrines.test/ouvidoria/consulta`);
    expect(confirmacao?.responderPara).toBe('contato@envio.test');

    const paraQuemAtende = mensagens.find((m) => m.para.includes('ana@envio.test'));
    expect(paraQuemAtende?.assunto).toMatch(/^Nova manifestação na Ouvidoria: /);
    expect(paraQuemAtende?.texto).not.toContain('Carla');
    expect(paraQuemAtende?.texto).not.toContain('biblioteca');
    expect(paraQuemAtende?.texto).toContain('http://localhost:3000/ouvidoria/');

    const fila = await obterPrismaPlataforma().avisoEmail.findMany({ where: { orgaoId: ORGAO } });
    expect(fila.every((aviso) => aviso.enviadoEm && aviso.destinatarios === 1 && aviso.segredo === null)).toBe(true);
  });

  it('solicitação do titular: confirmação ao titular e aviso a quem atende e ao encarregado', async () => {
    comoVitrine();
    await registrarSolicitacao(
      ORGAO,
      {
        direito: 'CORRECAO',
        nome: 'Davi Titular',
        email: 'davi@titular.test',
        telefone: null,
        descricao: 'Meu telefone no cadastro de visitantes está desatualizado.',
        ip: null,
      },
      new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`),
    );
    comoPainel();
    const transporte = transporteDeTeste();
    await processarAvisos({ transporte });
    const mensagens = doOrgao(transporte.enviadas);
    expect(mensagens.find((m) => m.para.includes('davi@titular.test'))?.texto).toMatch(/Chave de consulta: [A-Za-z0-9_-]{32}/);
    const paraQuemAtende = mensagens.find((m) => m.assunto.startsWith('Nova solicitação do titular (LGPD)'));
    expect(paraQuemAtende?.para).toEqual(['ana@envio.test', 'dpo@envio.test']);
    expect(paraQuemAtende?.texto).not.toContain('Davi');
  });

  it('sem transporte (sem SMTP), nada sai e a fila espera', async () => {
    comoPainel();
    const resumo = await processarAvisos({ transporte: null });
    expect(resumo.enviados).toBe(0);
  });
});
