/**
 * P10 da revisão de 2026-12-14: o IP dos protocolos e o registro de acessos saem depois de 6
 * meses (e só eles), e a fila de avisos não aceita a chave de consulta em texto puro.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  apagarAcessosAntigos,
  apagarIpsAntigos,
  type DadosDaManifestacao,
  implantarOrgao,
  obterPrisma,
  obterPrismaPlataforma,
  registrarAcesso,
  registrarManifestacao,
} from '../src';
import { URLS_TESTE } from './ambiente';

const ORGAO = 'orgao-retencao';
const DIA = 24 * 60 * 60 * 1000;
const SETE_MESES = 213 * DIA;

const DADOS: DadosDaManifestacao = {
  tipo: 'RECLAMACAO',
  anonima: false,
  nome: 'Rita Cidadã',
  email: 'rita@cidada.test',
  telefone: null,
  assunto: 'Calçada',
  mensagem: 'A calçada da escola está quebrada.',
  ip: '198.51.100.77',
};

/** Data civil (meia-noite UTC), como a vitrine passa o dia do recebimento. */
const diaCivil = (data: Date) => new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()));

const painel = new pg.Client({ connectionString: URLS_TESTE.app });
let antiga = '';
let recente = '';

async function idPeloProtocolo(protocolo: string): Promise<string> {
  const numero = Number(protocolo.split('-')[2]);
  const linha = await obterPrismaPlataforma().manifestacao.findFirstOrThrow({ where: { orgaoId: ORGAO, numero }, select: { id: true } });
  return linha.id;
}

beforeAll(async () => {
  await implantarOrgao(obterPrismaPlataforma(), {
    id: ORGAO,
    nome: 'Câmara Retenção',
    slug: ORGAO,
    cnpj: '00.000.000/0000-46',
    uf: 'MT',
    municipio: 'Retenção',
  });
  // A vitrine registra (uma de 7 meses atrás e uma de hoje); o resto do teste é o painel.
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
  const quando = new Date(Date.now() - SETE_MESES);
  antiga = await idPeloProtocolo((await registrarManifestacao(ORGAO, DADOS, diaCivil(quando), quando)).protocolo);
  recente = await idPeloProtocolo((await registrarManifestacao(ORGAO, DADOS, diaCivil(new Date()))).protocolo);
  await obterPrisma().$disconnect();
  process.env.DATABASE_URL = URLS_TESTE.app;
  await painel.connect();
  await painel.query(`SELECT set_config('app.orgao_id', $1, false)`, [ORGAO]);
});

afterAll(async () => {
  await painel.end();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

const daManifestacao = (id: string) =>
  obterPrismaPlataforma().manifestacao.findUniqueOrThrow({ where: { id }, select: { ip: true, atualizadaEm: true } });

describe('IP dos protocolos', () => {
  it('o painel não apaga o IP de protocolo recente nem troca IP', async () => {
    await expect(painel.query(`UPDATE manifestacao SET ip = NULL WHERE id = $1`, [recente])).rejects.toThrow(/6 meses/);
    await expect(painel.query(`UPDATE manifestacao SET ip = '203.0.113.1' WHERE id = $1`, [antiga])).rejects.toThrow(/6 meses/);
  });

  it('depois de 6 meses o IP sai, sem mudar a data de atualização que o cidadão vê', async () => {
    const antes = await daManifestacao(antiga);
    expect(await apagarIpsAntigos(ORGAO)).toBe(1);
    expect(await daManifestacao(antiga)).toEqual({ ip: null, atualizadaEm: antes.atualizadaEm });
    expect((await daManifestacao(recente)).ip).toBe(DADOS.ip);
    // Rodar de novo não faz nada.
    expect(await apagarIpsAntigos(ORGAO)).toBe(0);
  });
});

describe('registro de acessos', () => {
  it('só o que passou de 6 meses sai', async () => {
    await registrarAcesso({ evento: 'login', email: 'antigo@retencao.test' }, new Date(Date.now() - SETE_MESES));
    await registrarAcesso({ evento: 'login', email: 'recente@retencao.test' });
    expect(await apagarAcessosAntigos()).toBeGreaterThanOrEqual(1);
    const emails = (await obterPrismaPlataforma().registroDeAcesso.findMany({ where: { email: { endsWith: '@retencao.test' } } })).map(
      (linha) => linha.email,
    );
    expect(emails).toEqual(['recente@retencao.test']);
  });
});

describe('fila de avisos', () => {
  it('não aceita a chave de consulta em texto puro, nem vinda da plataforma', async () => {
    const agora = new Date();
    await expect(
      obterPrismaPlataforma().avisoEmail.create({
        data: { orgaoId: ORGAO, tipo: 'MANIFESTACAO_RECEBIDA', referenciaId: recente, segredo: 'chave-em-texto-puro', criadoEm: agora, proximaTentativaEm: agora },
      }),
    ).rejects.toThrow(/aviso_email_segredo_cifrado/);
  });
});
