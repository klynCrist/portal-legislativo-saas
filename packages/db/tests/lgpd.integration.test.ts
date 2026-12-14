/**
 * Fase 5d: solicitações do titular (LGPD, art. 18). A vitrine registra e só enxerga a
 * solicitação com a chave; o painel responde sem mudar o que o titular escreveu, com
 * aviso por e-mail na mesma transação. Protocolo LGPD numerado por órgão e ano.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  abrirSegredo,
  type AutorDaAlteracao,
  comOrgao,
  consultarSolicitacao,
  type DadosDaSolicitacao,
  enfileirarNaVitrine,
  hashDaChave,
  implantarOrgao,
  iniciarAnaliseDaSolicitacao,
  itensDoAlertaDePrazos,
  listarHistorico,
  listarSolicitacoes,
  obterPrisma,
  obterPrismaPlataforma,
  obterSolicitacao,
  registrarArquivo,
  registrarSolicitacao,
  responderSolicitacao,
  resumoDaLgpd,
  somarDias,
} from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-lgpd-a';
const B = 'orgao-lgpd-b';
const AUTOR: AutorDaAlteracao = { usuarioId: 'encarregada-1', nome: 'Pessoa Encarregada', email: 'dpo@a.test', ip: '203.0.113.10' };

const dia = (texto: string) => new Date(`${texto}T00:00:00Z`);
const hojeUtc = () => dia(new Date().toISOString().slice(0, 10));

function solicitacao(dados: Partial<DadosDaSolicitacao> = {}): DadosDaSolicitacao {
  return {
    direito: 'CONFIRMACAO_E_ACESSO',
    nome: 'Rita Titular',
    email: 'rita@titular.test',
    telefone: null,
    descricao: 'Quero saber que dados meus a Câmara guarda no cadastro de visitantes.',
    ip: '198.51.100.50',
    ...dados,
  };
}

const comoVitrine = () => {
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
};
const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

async function idPeloProtocolo(orgaoId: string, protocolo: string): Promise<string> {
  const [, ano, numero] = protocolo.split('-');
  const linha = await obterPrismaPlataforma().solicitacaoDoTitular.findFirst({
    where: { orgaoId, ano: Number(ano), numero: Number(numero) },
    select: { id: true },
  });
  if (!linha) throw new Error(`${protocolo} não encontrado`);
  return linha.id;
}

let registrada = { protocolo: '', chave: '', id: '' };
let pdfDeA = '';
let pdfDeB = '';

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '72'],
    [B, '73'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  comoPainel();
  const pdf = (chave: string) => ({
    chave,
    caminho: `x/2026/11/${chave}.pdf`,
    nome: 'dados.pdf',
    nomeOriginal: 'Dados.pdf',
    tipo: 'application/pdf',
    bytes: 2048,
    largura: null,
    altura: null,
    variantes: [],
  });
  pdfDeA = (await registrarArquivo(A, 'u', pdf('pdf-lgpd-a'))).id;
  pdfDeB = (await registrarArquivo(B, 'u', pdf('pdf-lgpd-b'))).id;
});

afterAll(async () => {
  comoPainel();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('LGPD na vitrine', () => {
  it('registra com protocolo LGPD por órgão e ano, prazo de 15 dias e os dois avisos', async () => {
    comoVitrine();
    const hoje = hojeUtc();
    const recebida = await registrarSolicitacao(A, solicitacao(), hoje);
    expect(recebida.protocolo).toBe(`LGPD-${hoje.getUTCFullYear()}-000001`);
    expect(recebida.prazo).toEqual(somarDias(hoje, 15));
    expect(recebida.chave).toMatch(/^[A-Za-z0-9_-]{32}$/);
    // Outro órgão começa do 1.
    expect((await registrarSolicitacao(B, solicitacao(), hoje)).protocolo).toBe(`LGPD-${hoje.getUTCFullYear()}-000001`);
    registrada = { ...recebida, id: await idPeloProtocolo(A, recebida.protocolo) };

    const fila = await obterPrismaPlataforma().avisoEmail.findMany({ where: { orgaoId: A, referenciaId: registrada.id } });
    expect(fila.map((aviso) => [aviso.tipo, abrirSegredo(aviso.segredo)]).sort()).toEqual([
      ['NOVA_SOLICITACAO', null],
      ['SOLICITACAO_RECEBIDA', recebida.chave],
    ]);
    // No banco fica só o hash da chave.
    expect(await obterPrismaPlataforma().solicitacaoDoTitular.findUnique({ where: { id: registrada.id }, select: { chaveHash: true } })).toEqual({
      chaveHash: hashDaChave(recebida.chave),
    });
  });

  it('consulta com protocolo e chave certos; sem eles, nada (e nada da identificação)', async () => {
    comoVitrine();
    const encontrada = await consultarSolicitacao(A, registrada.protocolo, registrada.chave);
    expect(encontrada).toMatchObject({ situacao: 'RECEBIDA', direito: 'CONFIRMACAO_E_ACESSO', decisao: null });
    expect(encontrada).not.toHaveProperty('nome');
    expect(encontrada).not.toHaveProperty('email');
    expect(await consultarSolicitacao(A, registrada.protocolo, 'A'.repeat(32))).toBeNull();
    expect(await consultarSolicitacao(B, registrada.protocolo, registrada.chave)).toBeNull();
  });

  it('sem a chave, a vitrine não lista, não altera e não enfileira aviso da solicitação', async () => {
    comoVitrine();
    expect(await comOrgao(A, (tx) => tx.solicitacaoDoTitular.findMany({ select: { id: true } }))).toEqual([]);
    await expect(comOrgao(A, (tx) => tx.solicitacaoDoTitular.updateMany({ data: { situacao: 'RESPONDIDA' } }))).rejects.toThrow(
      /permission denied/i,
    );
    await expect(comOrgao(A, (tx) => tx.solicitacaoDoTitular.findFirst({ select: { email: true } }))).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => enfileirarNaVitrine(tx, A, 'NOVA_SOLICITACAO', registrada.id, new Date()))).rejects.toThrow(
      /row-level security/i,
    );
  });
});

describe('LGPD no painel', () => {
  it('caixa, resumo e detalhe com a identificação, só do órgão', async () => {
    comoPainel();
    const hoje = hojeUtc();
    expect((await listarSolicitacoes(A, { situacao: 'abertas' }, hoje)).itens.map((s) => s.nome)).toEqual(['Rita Titular']);
    expect((await listarSolicitacoes(A, { situacao: 'todas', busca: 'rita' }, hoje)).total).toBe(1);
    expect((await listarSolicitacoes(A, { situacao: 'todas', direito: 'CORRECAO' }, hoje)).total).toBe(0);
    expect(await resumoDaLgpd(A, hoje)).toEqual({ abertas: 1, vencendo: 0, vencidas: 0 });
    expect(await obterSolicitacao(A, registrada.id)).toMatchObject({ nome: 'Rita Titular', email: 'rita@titular.test' });
    expect(await obterSolicitacao(B, registrada.id)).toBeNull();
  });

  it('análise e resposta com PDF do órgão, aviso ao titular e histórico sem dados pessoais', async () => {
    comoPainel();
    expect(await iniciarAnaliseDaSolicitacao(A, AUTOR, registrada.id)).toEqual({ ok: true, id: registrada.id });
    expect(await iniciarAnaliseDaSolicitacao(A, AUTOR, registrada.id)).toEqual({ ok: false, erro: 'ja-em-analise' });
    // PDF de outro órgão não serve.
    expect(
      await responderSolicitacao(A, AUTOR, registrada.id, { decisao: 'ATENDIDA', resposta: 'Segue a cópia.', arquivoId: pdfDeB }),
    ).toEqual({ ok: false, erro: 'arquivo-inexistente' });
    expect(
      await responderSolicitacao(A, AUTOR, registrada.id, { decisao: 'ATENDIDA', resposta: 'Segue a cópia dos seus dados.', arquivoId: pdfDeA }),
    ).toEqual({ ok: true, id: registrada.id });
    expect(
      await responderSolicitacao(A, AUTOR, registrada.id, { decisao: 'NEGADA', resposta: 'Outra resposta.', arquivoId: null }),
    ).toEqual({ ok: false, erro: 'ja-respondida' });

    const fila = await obterPrismaPlataforma().avisoEmail.findMany({ where: { orgaoId: A, referenciaId: registrada.id } });
    expect(fila.map((aviso) => aviso.tipo).sort()).toEqual(['NOVA_SOLICITACAO', 'SOLICITACAO_RECEBIDA', 'SOLICITACAO_RESPONDIDA']);

    const ultima = (await listarHistorico(A, 1, 1)).itens[0];
    expect(ultima).toMatchObject({ acao: 'solicitacao_titular.respondida' });
    expect(JSON.stringify(ultima)).not.toContain('rita@titular.test');

    comoVitrine();
    expect(await consultarSolicitacao(A, registrada.protocolo, registrada.chave)).toMatchObject({
      situacao: 'RESPONDIDA',
      decisao: 'ATENDIDA',
      resposta: 'Segue a cópia dos seus dados.',
      arquivo: expect.objectContaining({ chave: 'pdf-lgpd-a' }),
    });
  });

  it('o painel não muda o que o titular escreveu nem apaga', async () => {
    comoPainel();
    await expect(
      comOrgao(A, (tx) => tx.solicitacaoDoTitular.updateMany({ where: { id: registrada.id }, data: { descricao: 'Outro texto.' } })),
    ).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.solicitacaoDoTitular.deleteMany())).rejects.toThrow(/permission denied/i);
  });

  it('solicitação perto do prazo entra no alerta diário', async () => {
    const hoje = hojeUtc();
    comoVitrine();
    // Prazo de 15 dias: recebida há 13, vence em 2.
    const vencendo = await registrarSolicitacao(B, solicitacao({ direito: 'CORRECAO' }), somarDias(hoje, -13));
    comoPainel();
    const itens = await itensDoAlertaDePrazos(B, hoje);
    expect(itens.map((item) => [item.protocolo, item.modulo])).toEqual([[vencendo.protocolo, 'lgpd']]);
    expect(await resumoDaLgpd(B, hoje)).toMatchObject({ abertas: 2, vencendo: 1 });
  });
});
