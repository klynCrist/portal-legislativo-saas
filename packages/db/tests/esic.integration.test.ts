/**
 * Fase 5b: e-SIC (Lei de Acesso à Informação). A vitrine registra o pedido e o recurso
 * e só os enxerga com a chave; o painel responde e decide o recurso sem mudar o que o
 * cidadão escreveu. Protocolo SIC por órgão e ano; estatísticas públicas sem dados pessoais.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  comOrgao,
  consultarPedido,
  type DadosDoArquivo,
  type DadosDoPedido,
  decidirRecurso,
  estatisticasDoEsic,
  hashDaChave,
  iniciarAnaliseDoPedido,
  implantarOrgao,
  listarPedidos,
  obterPedido,
  obterPrisma,
  obterPrismaPlataforma,
  prorrogarPedido,
  recorrer,
  registrarArquivo,
  registrarManifestacao,
  registrarPedido,
  responderPedido,
  resumoDoEsic,
} from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-esic-a';
const B = 'orgao-esic-b';
const C = 'orgao-esic-c';
const D = 'orgao-esic-d';
const AUTOR: AutorDaAlteracao = { usuarioId: 'sic-1', nome: 'Pessoa do SIC', email: 'sic@a.test', ip: '203.0.113.8' };
const DIA = 24 * 60 * 60 * 1000;

const dia = (texto: string) => new Date(`${texto}T00:00:00Z`);
const mais = (data: Date, dias: number) => new Date(data.getTime() + dias * DIA);

let pdfDeA = '';
let pdfDeB = '';
let fotoDeA = '';

function pedido(dados: Partial<DadosDoPedido> = {}): DadosDoPedido {
  return {
    nome: 'João Requerente',
    email: 'joao@requerente.test',
    telefone: '(65) 98888-0000',
    pedido: 'Quero a lista de contratos de limpeza da Câmara assinados em 2025, com valores e empresas.',
    ip: '198.51.100.30',
    ...dados,
  };
}

function arquivo(chave: string, tipo: string): DadosDoArquivo {
  const pdf = tipo === 'application/pdf';
  return {
    chave,
    caminho: `x/2026/11/${chave}.${pdf ? 'pdf' : 'jpg'}`,
    nome: pdf ? 'contratos.pdf' : 'foto.jpg',
    nomeOriginal: pdf ? 'Contratos.pdf' : 'Foto.jpg',
    tipo,
    bytes: 4096,
    largura: pdf ? null : 800,
    altura: pdf ? null : 600,
    variantes: [],
  };
}

const comoVitrine = () => {
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
};
const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

/** O id que o painel usa (a vitrine não tem como saber). */
async function idDoPedido(orgaoId: string, protocolo: string) {
  const [, ano, numero] = protocolo.split('-');
  const linha = await obterPrismaPlataforma().pedidoDeInformacao.findFirst({
    where: { orgaoId, ano: Number(ano), numero: Number(numero) },
    select: { id: true },
  });
  if (!linha) throw new Error(`pedido ${protocolo} não encontrado`);
  return linha.id;
}

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '87'],
    [B, '88'],
    [C, '89'],
    [D, '86'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  comoPainel();
  pdfDeA = (await registrarArquivo(A, 'u', arquivo('pdf-esic-a', 'application/pdf'))).id;
  pdfDeB = (await registrarArquivo(B, 'u', arquivo('pdf-esic-b', 'application/pdf'))).id;
  fotoDeA = (await registrarArquivo(A, 'u', arquivo('foto-esic-a', 'image/jpeg'))).id;
});

afterAll(async () => {
  comoPainel();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('e-SIC na vitrine', () => {
  it('protocolo SIC por órgão e por ano, separado do da Ouvidoria, com prazo de 20 dias', async () => {
    comoVitrine();
    const primeiro = await registrarPedido(A, pedido(), dia('2026-11-21'));
    await registrarManifestacao(A, { tipo: 'ELOGIO', anonima: true, nome: null, email: null, telefone: null, assunto: 'Elogio ao SIC', mensagem: 'Atendimento muito bom no balcão da Câmara.', ip: null }, dia('2026-11-21'));
    const segundo = await registrarPedido(A, pedido(), dia('2026-11-21'));
    const deB = await registrarPedido(B, pedido(), dia('2026-11-21'));
    expect([primeiro.protocolo, segundo.protocolo, deB.protocolo]).toEqual(['SIC-2026-000001', 'SIC-2026-000002', 'SIC-2026-000001']);
    expect(primeiro.prazo).toEqual(dia('2026-12-11'));
    expect(primeiro.chave).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it('consulta só com protocolo e chave certos; não lista, não vê a identificação, não altera', async () => {
    comoVitrine();
    const { protocolo, chave } = await registrarPedido(A, pedido({ pedido: 'Quantos servidores comissionados a Câmara tem hoje?' }), dia('2026-11-22'));
    const outro = await registrarPedido(A, pedido(), dia('2026-11-22'));

    expect(await consultarPedido(A, protocolo, chave)).toMatchObject({
      situacao: 'RECEBIDO',
      pedido: 'Quantos servidores comissionados a Câmara tem hoje?',
      decisao: null,
      recurso: null,
      arquivo: null,
    });
    expect(await consultarPedido(A, protocolo, outro.chave)).toBeNull();
    expect(await consultarPedido(B, protocolo, chave)).toBeNull();

    expect(await comOrgao(A, (tx) => tx.pedidoDeInformacao.findMany({ select: { id: true } }))).toEqual([]);
    await expect(
      comOrgao(A, async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.chave_consulta', ${hashDaChave(chave)}, true)`;
        return tx.$queryRaw`SELECT nome, email FROM pedido_informacao`;
      }),
    ).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.pedidoDeInformacao.updateMany({ data: { situacao: 'RESPONDIDO' } }))).rejects.toThrow(
      /permission denied/i,
    );
    await expect(comOrgao(A, (tx) => tx.pedidoDeInformacao.deleteMany())).rejects.toThrow(/permission denied/i);
  });
});

describe('e-SIC no painel', () => {
  it('análise, prorrogação de 10 dias uma vez e resposta com PDF do órgão; histórico sem dados pessoais', async () => {
    comoVitrine();
    const { protocolo, chave } = await registrarPedido(A, pedido(), dia('2026-11-23'));
    comoPainel();
    const id = await idDoPedido(A, protocolo);

    expect(await obterPedido(A, id)).toMatchObject({ nome: 'João Requerente', email: 'joao@requerente.test', situacao: 'RECEBIDO' });
    expect(await iniciarAnaliseDoPedido(A, AUTOR, id)).toEqual({ ok: true, id });
    expect(await iniciarAnaliseDoPedido(A, AUTOR, id)).toEqual({ ok: false, erro: 'ja-em-analise' });
    expect(await prorrogarPedido(A, AUTOR, id, 'Os contratos estão no arquivo geral, que fica fechado esta semana.')).toEqual({ ok: true, id });
    expect(await prorrogarPedido(A, AUTOR, id, 'De novo.')).toEqual({ ok: false, erro: 'ja-prorrogado' });
    expect((await obterPedido(A, id))?.prazo).toEqual(dia('2026-12-23'));

    const resposta = { decisao: 'CONCEDIDO' as const, resposta: 'Segue a lista dos contratos de limpeza de 2025.' };
    expect(await responderPedido(A, AUTOR, id, { ...resposta, arquivoId: pdfDeB }, dia('2026-11-30'))).toEqual({
      ok: false,
      erro: 'arquivo-inexistente',
    });
    expect(await responderPedido(A, AUTOR, id, { ...resposta, arquivoId: fotoDeA }, dia('2026-11-30'))).toEqual({
      ok: false,
      erro: 'arquivo-inexistente',
    });
    expect(await responderPedido(A, AUTOR, id, { ...resposta, arquivoId: pdfDeA }, dia('2026-11-30'))).toEqual({ ok: true, id });
    expect(await responderPedido(A, AUTOR, id, { ...resposta, arquivoId: null }, dia('2026-11-30'))).toEqual({
      ok: false,
      erro: 'ja-respondido',
    });

    const registros = await obterPrismaPlataforma().auditoria.findMany({
      where: { entidade: 'pedido_informacao', entidadeId: id },
      orderBy: { criadoEm: 'asc' },
    });
    expect(registros.map((r) => r.resumo)).toEqual([
      `Iniciou a análise do pedido ${protocolo}`,
      `Prorrogou o prazo do pedido ${protocolo} para 23/12/2026`,
      `Respondeu o pedido ${protocolo} (acesso concedido)`,
    ]);
    expect(JSON.stringify(registros.map((r) => [r.antes, r.depois]))).not.toMatch(/João|joao@|98888/);

    comoVitrine();
    expect(await consultarPedido(A, protocolo, chave)).toMatchObject({
      situacao: 'RESPONDIDO',
      decisao: 'CONCEDIDO',
      resposta: 'Segue a lista dos contratos de limpeza de 2025.',
      limiteDoRecurso: dia('2026-12-10'),
      justificativaProrrogacao: 'Os contratos estão no arquivo geral, que fica fechado esta semana.',
      arquivo: { chave: 'pdf-esic-a', tipo: 'application/pdf' },
    });
  });

  it('o painel não muda o pedido nem as razões do recurso, não cria nem apaga, e não vê outro órgão', async () => {
    comoVitrine();
    const { protocolo } = await registrarPedido(A, pedido(), dia('2026-11-24'));
    comoPainel();
    const id = await idDoPedido(A, protocolo);
    await expect(comOrgao(A, (tx) => tx.pedidoDeInformacao.updateMany({ where: { id }, data: { pedido: 'Trocado' } }))).rejects.toThrow(
      /permission denied/i,
    );
    await expect(comOrgao(A, (tx) => tx.pedidoDeInformacao.deleteMany({ where: { id } }))).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.recursoDeInformacao.updateMany({ data: { razoes: 'Trocadas' } }))).rejects.toThrow(
      /permission denied/i,
    );
    expect(await obterPedido(B, id)).toBeNull();
    expect(await responderPedido(B, AUTOR, id, { decisao: 'NEGADO', resposta: 'Invasão.', arquivoId: null }, dia('2026-11-24'))).toEqual({
      ok: false,
      erro: 'nao-encontrado',
    });
  });
});

describe('recurso', () => {
  it('só depois da resposta, uma vez, até o 10º dia e só com a chave; a autoridade decide uma vez', async () => {
    comoVitrine();
    const { protocolo, chave } = await registrarPedido(A, pedido({ pedido: 'Cópia do contrato de locação do prédio anexo.' }), dia('2026-11-02'));
    const razoes = 'O contrato de locação é público: a Câmara não indicou o sigilo que alega.';
    expect(await recorrer(A, protocolo, chave, razoes, dia('2026-11-05'))).toEqual({ ok: false, erro: 'sem-resposta' });

    comoPainel();
    const id = await idDoPedido(A, protocolo);
    expect(await decidirRecurso(A, AUTOR, id, { decisao: 'PROVIDO', resposta: 'Sem recurso ainda.', arquivoId: null })).toEqual({
      ok: false,
      erro: 'sem-recurso',
    });
    await responderPedido(A, AUTOR, id, { decisao: 'NEGADO', resposta: 'Contrato com cláusula de sigilo.', arquivoId: null }, dia('2026-11-10'));

    comoVitrine();
    const outro = await registrarPedido(A, pedido(), dia('2026-11-02'));
    expect(await recorrer(A, protocolo, outro.chave, razoes, dia('2026-11-12'))).toEqual({ ok: false, erro: 'nao-encontrado' });
    expect(await recorrer(A, protocolo, chave, razoes, dia('2026-11-21'))).toEqual({ ok: false, erro: 'fora-do-prazo' });
    expect(await recorrer(A, protocolo, chave, razoes, dia('2026-11-20'))).toEqual({ ok: true, id });
    expect(await recorrer(A, protocolo, chave, razoes, dia('2026-11-20'))).toEqual({ ok: false, erro: 'ja-recorreu' });
    expect((await consultarPedido(A, protocolo, chave))?.recurso).toMatchObject({ razoes, prazo: dia('2026-11-25'), decisao: null });

    // No banco: recurso de pedido sem a chave dele (ou sem resposta) não entra, nem por SQL direto.
    const idDoOutro = await idDoPedido(A, outro.protocolo);
    await expect(
      comOrgao(A, async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.chave_consulta', ${hashDaChave(chave)}, true)`;
        return tx.$executeRaw`
          INSERT INTO recurso_informacao (id, orgao_id, pedido_id, razoes, prazo, atualizado_em)
          VALUES ('recurso-invasor', ${A}, ${idDoOutro}, 'x', '2026-12-01', now())`;
      }),
    ).rejects.toThrow(/row-level security/i);

    comoPainel();
    expect(
      await decidirRecurso(A, AUTOR, id, { decisao: 'PROVIDO', resposta: 'O sigilo não se aplica. Segue o contrato.', arquivoId: pdfDeA }),
    ).toEqual({ ok: true, id });
    expect(await decidirRecurso(A, AUTOR, id, { decisao: 'NAO_PROVIDO', resposta: 'De novo.', arquivoId: null })).toEqual({
      ok: false,
      erro: 'recurso-ja-decidido',
    });

    comoVitrine();
    expect((await consultarPedido(A, protocolo, chave))?.recurso).toMatchObject({
      decisao: 'PROVIDO',
      resposta: 'O sigilo não se aplica. Segue o contrato.',
      arquivo: { chave: 'pdf-esic-a' },
    });
  });
});

describe('caixa e relatório', () => {
  it('em aberto pelo prazo, em recurso, vencidos, busca por nome, pedido e protocolo, e o resumo do início', async () => {
    const hoje = dia(new Date().toISOString().slice(0, 10));
    comoVitrine();
    const vencido = await registrarPedido(C, pedido({ nome: 'Ana Vencida', pedido: 'Pedido que venceu.' }), mais(hoje, -25));
    await registrarPedido(C, pedido({ nome: 'Bruno No Prazo', pedido: 'Pedido no prazo.' }), hoje);
    const respondido = await registrarPedido(C, pedido({ nome: 'Carla Recorre', pedido: 'Pedido com recurso.' }), mais(hoje, -3));

    comoPainel();
    await responderPedido(C, AUTOR, await idDoPedido(C, respondido.protocolo), { decisao: 'NEGADO', resposta: 'Negado.', arquivoId: null }, hoje);
    comoVitrine();
    await recorrer(C, respondido.protocolo, respondido.chave, 'Discordo da negativa.', hoje);

    comoPainel();
    expect(await resumoDoEsic(C, hoje)).toEqual({ abertos: 2, recursos: 1, vencidos: 1 });
    expect((await listarPedidos(C, { situacao: 'abertos' }, hoje)).itens.map((p) => p.nome)).toEqual(['Ana Vencida', 'Bruno No Prazo']);
    expect((await listarPedidos(C, { situacao: 'em-recurso' }, hoje)).itens.map((p) => p.nome)).toEqual(['Carla Recorre']);
    expect((await listarPedidos(C, { situacao: 'respondidos' }, hoje)).total).toBe(0);
    expect((await listarPedidos(C, { situacao: 'todos', prazo: 'vencidos' }, hoje)).itens.map((p) => p.nome)).toEqual(['Ana Vencida']);
    expect((await listarPedidos(C, { situacao: 'todos', busca: 'bruno' }, hoje)).itens.map((p) => p.nome)).toEqual(['Bruno No Prazo']);
    expect((await listarPedidos(C, { situacao: 'todos', busca: 'com recurso' }, hoje)).total).toBe(1);
    expect((await listarPedidos(C, { situacao: 'todos', busca: vencido.protocolo }, hoje)).itens.map((p) => p.nome)).toEqual(['Ana Vencida']);
  });

  it('estatísticas públicas por ano: só contagens, e só do órgão pedido', async () => {
    comoVitrine();
    const [doAno] = await estatisticasDoEsic(C, 'America/Cuiaba');
    expect(doAno).toMatchObject({ recebidos: 3, emAndamento: 2, negados: 1, recursos: 1, recursosProvidos: 0 });
    const deB = await estatisticasDoEsic(B, 'America/Cuiaba');
    expect(deB.reduce((soma, ano) => soma + ano.recebidos, 0)).toBe(1);
    // A função não devolve nada além de números e do ano.
    const [linha] = await obterPrisma().$queryRaw<Record<string, unknown>[]>`
      SELECT * FROM estatisticas_do_esic(${C}, 'America/Cuiaba')`;
    expect(Object.keys(linha ?? {}).sort()).toEqual([
      'ano',
      'concedidos',
      'dias_para_responder',
      'em_andamento',
      'negados',
      'outras_respostas',
      'parcialmente_concedidos',
      'recebidos',
      'recursos',
      'recursos_providos',
      'respondidos_no_prazo',
    ]);
  });

  it('no prazo e tempo médio contam o dia no fuso do órgão, não em UTC', async () => {
    // Os dois chegam às 8h de 02/03 em Cuiabá (12h em UTC): prazo em 22/03.
    const recebidoEm = new Date('2026-03-02T12:00:00Z');
    comoVitrine();
    const noUltimoDia = await registrarPedido(D, pedido(), dia('2026-03-02'), recebidoEm);
    const noMesmoDia = await registrarPedido(D, pedido(), dia('2026-03-02'), recebidoEm);
    comoPainel();
    const resposta = { decisao: 'CONCEDIDO', resposta: 'Segue a lista pedida.', arquivoId: null } as const;
    const ids = [await idDoPedido(D, noUltimoDia.protocolo), await idDoPedido(D, noMesmoDia.protocolo)];
    for (const id of ids) expect((await responderPedido(D, AUTOR, id, resposta, dia('2026-03-02'))).ok).toBe(true);
    // Respostas às 23h30 de 22/03 e às 23h de 02/03 em Cuiabá: em UTC, já são 23/03 e 03/03.
    const plataforma = obterPrismaPlataforma();
    await plataforma.pedidoDeInformacao.update({ where: { id: ids[0] }, data: { respondidoEm: new Date('2026-03-23T03:30:00Z') } });
    await plataforma.pedidoDeInformacao.update({ where: { id: ids[1] }, data: { respondidoEm: new Date('2026-03-03T03:00:00Z') } });

    comoVitrine();
    expect(await estatisticasDoEsic(D, 'America/Cuiaba')).toEqual([
      expect.objectContaining({ ano: 2026, recebidos: 2, concedidos: 2, respondidosNoPrazo: 2, diasParaResponder: 10 }),
    ]);
    // Contando em UTC, a do último dia sairia fora do prazo e a média subiria um dia.
    expect(await estatisticasDoEsic(D, 'UTC')).toEqual([expect.objectContaining({ respondidosNoPrazo: 1, diasParaResponder: 11 })]);
  });
});
