/**
 * Fase 5a: Ouvidoria. A vitrine (papel `portal_vitrine`) registra a manifestação e só
 * a enxerga com a chave de consulta; o painel (`portal_app`) conduz o atendimento sem
 * mudar o que o cidadão escreveu. Protocolo numerado por órgão e ano.
 */
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  arquivarManifestacao,
  comOrgao,
  consultarManifestacao,
  type DadosDaManifestacao,
  iniciarAnalise,
  implantarOrgao,
  listarHistorico,
  listarManifestacoes,
  obterManifestacao,
  obterPrisma,
  obterPrismaPlataforma,
  prorrogarPrazo,
  registrarManifestacao,
  responderManifestacao,
  resumoDaOuvidoria,
} from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-ouvidoria-a';
const B = 'orgao-ouvidoria-b';
const C = 'orgao-ouvidoria-c';
const AUTOR: AutorDaAlteracao = { usuarioId: 'ouvidor-1', nome: 'Pessoa Ouvidora', email: 'ouvidoria@a.test', ip: '203.0.113.7' };
const DIA = 24 * 60 * 60 * 1000;

/** Data civil (meia-noite UTC), como a vitrine passa o dia do recebimento. */
const dia = (texto: string) => new Date(`${texto}T00:00:00Z`);
const hojeUtc = () => dia(new Date().toISOString().slice(0, 10));

function manifestacao(dados: Partial<DadosDaManifestacao> = {}): DadosDaManifestacao {
  return {
    tipo: 'RECLAMACAO',
    anonima: false,
    nome: 'Maria Cidadã',
    email: 'maria@cidada.test',
    telefone: '(65) 99999-0000',
    assunto: 'Buraco na rua da escola',
    mensagem: 'Há um buraco grande em frente à escola municipal há duas semanas.',
    ip: '198.51.100.20',
    ...dados,
  };
}

/** O cliente da aplicação troca de papel quando a URL muda (veja `cliente.ts`). */
const comoVitrine = () => {
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
};
const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

async function ultimaAcao(orgaoId: string) {
  comoPainel();
  return (await listarHistorico(orgaoId, 1, 1)).itens[0];
}

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '96'],
    [B, '97'],
    [C, '98'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
});

afterAll(async () => {
  comoPainel();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('Ouvidoria na vitrine', () => {
  it('protocolo sequencial por órgão e por ano, prazo de 30 dias e chave de 32 caracteres', async () => {
    comoVitrine();
    const primeira = await registrarManifestacao(A, manifestacao(), dia('2026-11-21'));
    const segunda = await registrarManifestacao(A, manifestacao({ tipo: 'SUGESTAO' }), dia('2026-11-21'));
    const deOutroOrgao = await registrarManifestacao(B, manifestacao(), dia('2026-11-21'));
    const doAnoSeguinte = await registrarManifestacao(A, manifestacao(), dia('2027-01-02'));

    expect([primeira.protocolo, segunda.protocolo, deOutroOrgao.protocolo, doAnoSeguinte.protocolo]).toEqual([
      'OUV-2026-000001',
      'OUV-2026-000002',
      'OUV-2026-000001',
      'OUV-2027-000001',
    ]);
    expect(primeira.prazo).toEqual(dia('2026-12-21'));
    expect(primeira.chave).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(primeira.chave).not.toBe(segunda.chave);
  });

  it('consulta só com o protocolo e a chave certos, e só no órgão certo', async () => {
    comoVitrine();
    const { protocolo, chave } = await registrarManifestacao(A, manifestacao({ assunto: 'Iluminação da praça' }), dia('2026-11-22'));
    const outra = await registrarManifestacao(A, manifestacao(), dia('2026-11-22'));

    expect(await consultarManifestacao(A, protocolo, chave)).toMatchObject({
      tipo: 'RECLAMACAO',
      situacao: 'RECEBIDA',
      assunto: 'Iluminação da praça',
      resposta: null,
    });
    expect(await consultarManifestacao(A, ` ${protocolo.toLowerCase()} `, chave)).not.toBeNull();
    expect(await consultarManifestacao(A, protocolo, outra.chave)).toBeNull();
    expect(await consultarManifestacao(A, outra.protocolo, chave)).toBeNull();
    expect(await consultarManifestacao(B, protocolo, chave)).toBeNull();
    expect(await consultarManifestacao(A, protocolo, 'curta')).toBeNull();
  });

  it('anônima: a identificação some, venha o que vier do formulário', async () => {
    comoVitrine();
    const { protocolo } = await registrarManifestacao(A, manifestacao({ tipo: 'DENUNCIA', anonima: true }), dia('2026-11-23'));
    const [, , numero] = protocolo.split('-');
    const gravada = await obterPrismaPlataforma().manifestacao.findFirst({ where: { orgaoId: A, ano: 2026, numero: Number(numero) } });
    expect(gravada).toMatchObject({ anonima: true, nome: null, email: null, telefone: null, ip: '198.51.100.20' });
  });

  it('a vitrine não lista, não lê o IP, não altera e não apaga', async () => {
    comoVitrine();
    const { chave } = await registrarManifestacao(A, manifestacao(), dia('2026-11-24'));
    // Sem a chave, o RLS esconde todas.
    expect(await comOrgao(A, (tx) => tx.manifestacao.findMany({ select: { id: true, assunto: true } }))).toEqual([]);
    // Colunas fora da consulta: nem com a chave.
    await expect(
      comOrgao(A, async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.chave_consulta', ${createHashHex(chave)}, true)`;
        return tx.$queryRaw`SELECT ip, responsavel_nome FROM manifestacao`;
      }),
    ).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.manifestacao.updateMany({ data: { situacao: 'RESPONDIDA' } }))).rejects.toThrow(
      /permission denied/i,
    );
    await expect(comOrgao(A, (tx) => tx.manifestacao.deleteMany())).rejects.toThrow(/permission denied/i);
  });
});

/** SHA-256 em hex, como `hashDaChave` (sem importar a função, para o teste não depender dela). */
function createHashHex(texto: string): string {
  return createHash('sha256').update(texto, 'utf8').digest('hex');
}

describe('Ouvidoria no painel', () => {
  it('análise, prorrogação uma vez e resposta, com histórico sem dados pessoais; o cidadão vê tudo na consulta', async () => {
    comoVitrine();
    const { protocolo, chave } = await registrarManifestacao(A, manifestacao({ assunto: 'Poda de árvore' }), dia('2026-11-25'));

    comoPainel();
    const { itens } = await listarManifestacoes(A, { situacao: 'abertas', busca: protocolo }, dia('2026-11-25'));
    expect(itens).toHaveLength(1);
    const id = itens[0]?.id ?? '';
    expect(await obterManifestacao(A, id)).toMatchObject({ nome: 'Maria Cidadã', email: 'maria@cidada.test', situacao: 'RECEBIDA' });

    expect(await iniciarAnalise(A, AUTOR, id)).toEqual({ ok: true, id });
    expect(await iniciarAnalise(A, AUTOR, id)).toEqual({ ok: false, erro: 'ja-em-analise' });
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'manifestacao.em_analise', resumo: `Iniciou a análise da manifestação ${protocolo}` });

    comoPainel();
    expect(await prorrogarPrazo(A, AUTOR, id, 'Depende de vistoria da Secretaria de Obras.')).toEqual({ ok: true, id });
    expect(await prorrogarPrazo(A, AUTOR, id, 'De novo.')).toEqual({ ok: false, erro: 'ja-prorrogada' });
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'manifestacao.prorrogada',
      resumo: `Prorrogou o prazo da manifestação ${protocolo} para 24/01/2027`,
    });

    comoPainel();
    expect(await responderManifestacao(A, AUTOR, id, 'A poda foi agendada para 10/12.')).toEqual({ ok: true, id });
    expect(await responderManifestacao(A, AUTOR, id, 'De novo.')).toEqual({ ok: false, erro: 'ja-concluida' });
    expect(await arquivarManifestacao(A, AUTOR, id, 'Tarde demais.')).toEqual({ ok: false, erro: 'ja-concluida' });
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'manifestacao.respondida', resumo: `Respondeu a manifestação ${protocolo}` });

    const registros = await obterPrismaPlataforma().auditoria.findMany({ where: { entidade: 'manifestacao', entidadeId: id } });
    expect(registros).toHaveLength(3);
    expect(JSON.stringify(registros.map((r) => [r.antes, r.depois]))).not.toMatch(/Maria|maria@|99999/);

    comoVitrine();
    expect(await consultarManifestacao(A, protocolo, chave)).toMatchObject({
      situacao: 'RESPONDIDA',
      resposta: 'A poda foi agendada para 10/12.',
      prazo: dia('2027-01-24'),
      justificativaProrrogacao: 'Depende de vistoria da Secretaria de Obras.',
    });
  });

  it('arquivar exige estar em aberto e mostra o motivo ao cidadão', async () => {
    comoVitrine();
    const { protocolo, chave } = await registrarManifestacao(A, manifestacao({ tipo: 'ELOGIO' }), dia('2026-11-26'));
    comoPainel();
    const id = (await listarManifestacoes(A, { situacao: 'abertas', busca: protocolo }, dia('2026-11-26'))).itens[0]?.id ?? '';
    expect(await arquivarManifestacao(A, AUTOR, id, 'Manifestação repetida (veja OUV-2026-000001).')).toEqual({ ok: true, id });
    comoVitrine();
    expect(await consultarManifestacao(A, protocolo, chave)).toMatchObject({
      situacao: 'ARQUIVADA',
      resposta: 'Manifestação repetida (veja OUV-2026-000001).',
    });
  });

  it('o painel não muda o que o cidadão escreveu, não cria nem apaga, e não vê outro órgão', async () => {
    comoVitrine();
    const { protocolo } = await registrarManifestacao(A, manifestacao(), dia('2026-11-27'));
    comoPainel();
    const id = (await listarManifestacoes(A, { situacao: 'abertas', busca: protocolo }, dia('2026-11-27'))).itens[0]?.id ?? '';

    await expect(comOrgao(A, (tx) => tx.manifestacao.updateMany({ where: { id }, data: { mensagem: 'Trocada' } }))).rejects.toThrow(
      /permission denied/i,
    );
    await expect(comOrgao(A, (tx) => tx.manifestacao.deleteMany({ where: { id } }))).rejects.toThrow(/permission denied/i);
    await expect(
      comOrgao(A, (tx) =>
        tx.manifestacao.create({
          data: { orgaoId: A, ano: 2026, numero: 999, tipo: 'ELOGIO', assunto: 'x', mensagem: 'x', chaveHash: 'x', prazo: dia('2026-12-31') },
        }),
      ),
    ).rejects.toThrow(/permission denied/i);

    expect(await obterManifestacao(B, id)).toBeNull();
    expect(await responderManifestacao(B, AUTOR, id, 'Invasão.')).toEqual({ ok: false, erro: 'nao-encontrada' });
    const deB = await listarManifestacoes(B, { situacao: 'todas' }, dia('2026-11-27'));
    expect(deB.itens.map((m) => m.id)).not.toContain(id);
    expect(deB.total).toBe(1);
  });

  it('caixa de entrada: vencidas, vencendo, ordem pelo prazo e resumo do início', async () => {
    const hoje = hojeUtc();
    comoVitrine();
    // Recebida há 40 dias: venceu há 10. Há 27: vence em 3. Hoje: prazo de 30 dias.
    const vencida = await registrarManifestacao(C, manifestacao({ assunto: 'Vencida' }), new Date(hoje.getTime() - 40 * DIA));
    await registrarManifestacao(C, manifestacao({ assunto: 'Vencendo' }), new Date(hoje.getTime() - 27 * DIA));
    await registrarManifestacao(C, manifestacao({ assunto: 'No prazo' }), hoje);

    comoPainel();
    expect(await resumoDaOuvidoria(C, hoje)).toEqual({ abertas: 3, vencendo: 1, vencidas: 1 });
    const abertas = await listarManifestacoes(C, { situacao: 'abertas' }, hoje);
    expect(abertas.itens.map((m) => m.assunto)).toEqual(['Vencida', 'Vencendo', 'No prazo']);
    expect((await listarManifestacoes(C, { situacao: 'abertas', prazo: 'vencidas' }, hoje)).itens.map((m) => m.assunto)).toEqual([
      'Vencida',
    ]);
    expect((await listarManifestacoes(C, { situacao: 'abertas', prazo: 'vencendo' }, hoje)).itens.map((m) => m.assunto)).toEqual([
      'Vencendo',
    ]);
    expect((await listarManifestacoes(C, { situacao: 'todas', busca: 'prazo' }, hoje)).itens.map((m) => m.assunto)).toEqual([
      'No prazo',
    ]);
    const numero = vencida.protocolo.split('-')[2] ?? '';
    expect((await listarManifestacoes(C, { situacao: 'todas', busca: String(Number(numero)) }, hoje)).total).toBeGreaterThanOrEqual(1);
  });
});
