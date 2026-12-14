/**
 * Fase 4c: agenda, documentos (e tipos) e transparência gravados pelo painel. Cada
 * gravação confere as referências no próprio órgão, registra a auditoria e chega à
 * vitrine (inclusive o PDF enviado, no lugar do link externo).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  atualizarDocumento,
  atualizarEvento,
  atualizarItemDeTransparencia,
  buscar,
  criarDocumento,
  criarEvento,
  criarItemDeTransparencia,
  type DadosDoArquivo,
  type DadosDoDocumento,
  type DadosDoEvento,
  type DadosDoItemDeTransparencia,
  excluirDocumento,
  excluirEvento,
  excluirItemDeTransparencia,
  excluirTipoDeDocumento,
  implantarOrgao,
  listarDocumentos,
  listarDocumentosDoPainel,
  listarEventosDoPainel,
  listarHistorico,
  listarTiposDeDocumento,
  listarItensDaTransparencia,
  listarTiposDeEvento,
  listarTransparenciaDoPainel,
  obterDocumento,
  obterDocumentoDoPainel,
  obterItemDeTransparenciaDoPainel,
  obterPrisma,
  obterPrismaPlataforma,
  registrarArquivo,
  resumoDaAgenda,
  salvarTipoDeDocumento,
  termosDeBusca,
} from '../src';

const A = 'orgao-cadastros-a';
const B = 'orgao-cadastros-b';
const DIA = 24 * 60 * 60 * 1000;
const AUTOR: AutorDaAlteracao = { usuarioId: 'u', nome: 'Pessoa Editora', email: 'editora@a.test', ip: '203.0.113.9' };

let tipoDeA = '';
let tipoDeB = '';
let pdfDeA = '';
let pdfDeB = '';
let fotoDeA = '';

function arquivo(chave: string, tipo: string): DadosDoArquivo {
  const pdf = tipo === 'application/pdf';
  return {
    chave,
    caminho: `x/2026/11/${chave}.${pdf ? 'pdf' : 'jpg'}`,
    nome: pdf ? 'lei-12-2026.pdf' : 'foto.jpg',
    nomeOriginal: pdf ? 'Lei 12-2026.pdf' : 'Foto.jpg',
    tipo,
    bytes: 182 * 1024,
    largura: pdf ? null : 1000,
    altura: pdf ? null : 800,
    variantes: [],
  };
}

function evento(dados: Partial<DadosDoEvento> = {}): DadosDoEvento {
  return {
    titulo: 'Sessão Ordinária',
    tipo: 'Sessão Ordinária',
    descricao: null,
    inicio: new Date(Date.now() + 2 * DIA),
    fim: null,
    local: 'Plenário',
    linkTransmissao: null,
    publicado: false,
    ...dados,
  };
}

function documento(dados: Partial<DadosDoDocumento> = {}): DadosDoDocumento {
  return {
    tipoId: tipoDeA,
    numero: 12,
    ano: 2026,
    ementa: 'Dispõe sobre o horário das unidades de saúde.',
    data: new Date('2026-11-10T00:00:00Z'),
    autoria: 'Poder Executivo',
    situacao: 'Sancionada',
    arquivoId: null,
    arquivoUrl: null,
    publicado: false,
    ...dados,
  };
}

function item(dados: Partial<DadosDoItemDeTransparencia> = {}): DadosDoItemDeTransparencia {
  return {
    categoria: 'PESSOAL',
    titulo: 'Folha de pagamento',
    descricao: null,
    url: 'https://folha.test/camara',
    arquivoId: null,
    referencia: null,
    data: null,
    ordem: 0,
    publicado: false,
    ...dados,
  };
}

async function ultimaAcao(orgaoId: string) {
  const { itens } = await listarHistorico(orgaoId, 1, 1);
  return itens[0];
}

async function totalNoHistorico(orgaoId: string) {
  return (await listarHistorico(orgaoId, 1, 1)).total;
}

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '91'],
    [B, '92'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  const tipoA = await salvarTipoDeDocumento(A, AUTOR, { nome: 'Lei Ordinária', slug: 'lei-ordinaria' });
  const tipoB = await salvarTipoDeDocumento(B, AUTOR, { nome: 'Lei Ordinária', slug: 'lei-ordinaria' });
  if (!tipoA.ok || !tipoB.ok) throw new Error('tipos de teste não foram criados');
  tipoDeA = tipoA.id;
  tipoDeB = tipoB.id;
  pdfDeA = (await registrarArquivo(A, 'u', arquivo('pdf-cadastros-a', 'application/pdf'))).id;
  pdfDeB = (await registrarArquivo(B, 'u', arquivo('pdf-cadastros-b', 'application/pdf'))).id;
  fotoDeA = (await registrarArquivo(A, 'u', arquivo('foto-cadastros-a', 'image/jpeg'))).id;
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('agenda no painel', () => {
  it('cria em rascunho, publica e tira do ar, com cada passo no histórico', async () => {
    const dados = evento();
    const criado = await criarEvento(A, AUTOR, dados);
    if (!criado.ok) throw new Error('não criou');
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'evento.criado', resumo: 'Criou o evento “Sessão Ordinária”' });

    expect(await atualizarEvento(A, AUTOR, criado.id, { ...dados, publicado: true })).toEqual({ ok: true, id: criado.id });
    expect((await ultimaAcao(A))?.acao).toBe('evento.publicado');
    await atualizarEvento(A, AUTOR, criado.id, { ...dados, publicado: false });
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'evento.despublicado', resumo: 'Tirou do ar o evento “Sessão Ordinária”' });

    // Salvar sem mudar nada não suja o histórico.
    const antes = await totalNoHistorico(A);
    await atualizarEvento(A, AUTOR, criado.id, { ...dados, publicado: false });
    expect(await totalNoHistorico(A)).toBe(antes);
  });

  it('separa próximos e passados, inclusive o evento sem término', async () => {
    const agora = new Date();
    await criarEvento(A, AUTOR, evento({ titulo: 'Audiência passada sem término', inicio: new Date(Date.now() - 3 * DIA) }));
    await criarEvento(
      A,
      AUTOR,
      evento({ titulo: 'Seminário que já terminou', inicio: new Date(Date.now() - 5 * DIA), fim: new Date(Date.now() - 4 * DIA) }),
    );
    await criarEvento(
      A,
      AUTOR,
      evento({ titulo: 'Congresso em andamento', inicio: new Date(Date.now() - DIA), fim: new Date(Date.now() + DIA), publicado: true }),
    );

    const titulos = async (periodo: 'proximos' | 'passados' | 'todos') =>
      (await listarEventosDoPainel(A, { periodo, busca: null }, agora)).itens.map((e) => e.titulo);
    expect(await titulos('passados')).toEqual(['Audiência passada sem término', 'Seminário que já terminou']);
    expect(await titulos('proximos')).toEqual(['Congresso em andamento', 'Sessão Ordinária']);
    expect(await titulos('todos')).toHaveLength(4);
    expect((await listarEventosDoPainel(A, { periodo: 'todos', situacao: 'publicado' }, agora)).total).toBe(1);
    expect(await resumoDaAgenda(A, agora)).toEqual({ proximos: 1, rascunhos: 3 });
    expect(await listarTiposDeEvento(A)).toEqual(['Sessão Ordinária']);
  });

  it('não altera nem exclui evento de outro órgão, e a exclusão guarda o evento no histórico', async () => {
    const { itens } = await listarEventosDoPainel(A, { periodo: 'todos', busca: 'seminário' }, new Date());
    const id = itens[0]?.id ?? '';
    expect(await atualizarEvento(B, AUTOR, id, evento())).toEqual({ ok: false, erro: 'nao-encontrado' });
    expect(await excluirEvento(B, AUTOR, id)).toEqual({ ok: false, erro: 'nao-encontrado' });

    expect(await excluirEvento(A, AUTOR, id)).toEqual({ ok: true, id });
    const registro = await obterPrismaPlataforma().auditoria.findFirst({ where: { entidadeId: id, acao: 'evento.excluido' } });
    expect(registro?.antes).toMatchObject({ titulo: 'Seminário que já terminou', local: 'Plenário' });
  });
});

describe('documentos no painel', () => {
  it('publica com o PDF enviado: a vitrine e a busca mostram o PDF no lugar do link', async () => {
    const criado = await criarDocumento(
      A,
      AUTOR,
      documento({ arquivoId: pdfDeA, arquivoUrl: 'https://leis.test/12', publicado: true }),
    );
    if (!criado.ok) throw new Error(`não criou: ${criado.erro}`);
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'documento_legislativo.publicado',
      resumo: 'Publicou o documento “Lei Ordinária nº 12/2026”',
    });

    const publicado = await obterDocumento(A, 'lei-ordinaria', 2026, 12);
    expect(publicado?.arquivoUrl).toBeNull();
    expect(publicado?.arquivo).toEqual({ chave: 'pdf-cadastros-a', nome: 'lei-12-2026.pdf', tipo: 'application/pdf', bytes: 182 * 1024 });
    expect((await listarDocumentos(A, {})).itens[0]?.arquivo?.chave).toBe('pdf-cadastros-a');
    expect((await buscar(A, termosDeBusca('unidades de saude'))).documentos?.itens[0]?.arquivo?.nome).toBe('lei-12-2026.pdf');
    expect((await obterDocumentoDoPainel(A, criado.id))?.arquivo?.id).toBe(pdfDeA);
  });

  it('recusa tipo e PDF de outro órgão, imagem no lugar do PDF e número repetido', async () => {
    expect(await criarDocumento(A, AUTOR, documento({ numero: 13, tipoId: tipoDeB }))).toEqual({ ok: false, erro: 'tipo-inexistente' });
    expect(await criarDocumento(A, AUTOR, documento({ numero: 13, arquivoId: pdfDeB }))).toEqual({
      ok: false,
      erro: 'arquivo-inexistente',
    });
    expect(await criarDocumento(A, AUTOR, documento({ numero: 13, arquivoId: fotoDeA }))).toEqual({
      ok: false,
      erro: 'arquivo-inexistente',
    });
    expect(await criarDocumento(A, AUTOR, documento())).toEqual({ ok: false, erro: 'numero-em-uso' });
    // O mesmo número em outro órgão não conflita.
    expect((await criarDocumento(B, AUTOR, documento({ tipoId: tipoDeB }))).ok).toBe(true);
  });

  it('link externo guarda o formato e o tamanho só enquanto o link for o mesmo', async () => {
    const migrado = await obterPrismaPlataforma().documentoLegislativo.create({
      data: {
        orgaoId: A,
        tipoId: tipoDeA,
        numero: 1,
        ano: 2020,
        ementa: 'Lei migrada do site antigo.',
        data: new Date('2020-03-01T00:00:00Z'),
        arquivoUrl: 'https://antigo.test/lei-1.pdf',
        arquivoFormato: 'PDF',
        arquivoBytes: 5000,
      },
    });
    const dados = documento({ numero: 1, ano: 2020, ementa: 'Lei migrada do site antigo, revisada.', arquivoUrl: 'https://antigo.test/lei-1.pdf' });
    await atualizarDocumento(A, AUTOR, migrado.id, dados);
    let salvo = await obterPrismaPlataforma().documentoLegislativo.findUnique({ where: { id: migrado.id } });
    expect([salvo?.arquivoFormato, salvo?.arquivoBytes]).toEqual(['PDF', 5000]);

    await atualizarDocumento(A, AUTOR, migrado.id, { ...dados, arquivoUrl: 'https://leis.test/lei-1' });
    salvo = await obterPrismaPlataforma().documentoLegislativo.findUnique({ where: { id: migrado.id } });
    expect([salvo?.arquivoUrl, salvo?.arquivoFormato, salvo?.arquivoBytes]).toEqual(['https://leis.test/lei-1', null, null]);
  });

  it('filtra por número, palavra e situação', async () => {
    const total = async (filtros: Parameters<typeof listarDocumentosDoPainel>[1]) => (await listarDocumentosDoPainel(A, filtros)).total;
    expect(await total({ busca: '12/2026' })).toBe(1);
    expect(await total({ busca: '12' })).toBe(1);
    expect(await total({ busca: 'MIGRADA' })).toBe(1);
    expect(await total({ ano: 2020 })).toBe(1);
    expect(await total({ situacao: 'publicado' })).toBe(1);
    expect(await total({ situacao: 'rascunho' })).toBe(1);
  });

  it('tipo: renomear não muda o endereço; com documentos, não exclui; nome repetido é recusado', async () => {
    expect(await salvarTipoDeDocumento(A, AUTOR, { id: tipoDeA, nome: 'Lei', slug: 'lei' })).toEqual({ ok: true, id: tipoDeA });
    const [tipo] = await listarTiposDeDocumento(A);
    expect(tipo).toMatchObject({ nome: 'Lei', slug: 'lei-ordinaria' });
    expect(await obterDocumento(A, 'lei-ordinaria', 2026, 12)).not.toBeNull();
    expect(await ultimaAcao(A)).toMatchObject({ resumo: 'Renomeou o tipo de documento “Lei Ordinária” para “Lei”' });

    expect(await excluirTipoDeDocumento(A, AUTOR, tipoDeA)).toEqual({ ok: false, erro: 'tipo-em-uso' });
    expect(await salvarTipoDeDocumento(A, AUTOR, { nome: 'LEI', slug: 'lei' })).toEqual({ ok: false, erro: 'nome-em-uso' });

    const novo = await salvarTipoDeDocumento(A, AUTOR, { nome: 'Requerimento', slug: 'requerimento' });
    if (!novo.ok) throw new Error('não criou');
    expect(await excluirTipoDeDocumento(A, AUTOR, novo.id)).toEqual({ ok: true, id: novo.id });
    expect(await excluirTipoDeDocumento(B, AUTOR, tipoDeA)).toEqual({ ok: false, erro: 'nao-encontrado' });
  });

  it('exclui guardando o documento no histórico; o PDF em uso não pode ser apagado', async () => {
    await expect(obterPrismaPlataforma().arquivo.delete({ where: { id: pdfDeA } })).rejects.toThrow();

    const { itens } = await listarDocumentosDoPainel(A, { busca: '12/2026' });
    const id = itens[0]?.id ?? '';
    expect(await excluirDocumento(B, AUTOR, id)).toEqual({ ok: false, erro: 'nao-encontrado' });
    expect(await excluirDocumento(A, AUTOR, id)).toEqual({ ok: true, id });
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'documento_legislativo.excluido', resumo: 'Excluiu o documento “Lei nº 12/2026”' });
    expect(await obterDocumento(A, 'lei-ordinaria', 2026, 12)).toBeNull();
  });
});

describe('transparência no painel', () => {
  it('item com PDF enviado: a vitrine e a busca mostram o arquivo', async () => {
    const criado = await criarItemDeTransparencia(
      A,
      AUTOR,
      item({ titulo: 'Relatório de Gestão Fiscal', categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS', arquivoId: pdfDeA, publicado: true }),
    );
    if (!criado.ok) throw new Error(`não criou: ${criado.erro}`);
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'item_transparencia.publicado',
      resumo: 'Publicou o item de transparência “Relatório de Gestão Fiscal”',
    });

    const [publicado] = (await listarItensDaTransparencia(A, 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS')).itens;
    expect(publicado).toMatchObject({ url: null, arquivo: { chave: 'pdf-cadastros-a', tipo: 'application/pdf' } });
    const encontrados = await buscar(A, termosDeBusca('gestao fiscal'));
    expect(encontrados.transparencia?.itens[0]).toMatchObject({ url: null, arquivo: { nome: 'lei-12-2026.pdf' } });
    expect((await obterItemDeTransparenciaDoPainel(A, criado.id))?.arquivo?.id).toBe(pdfDeA);
  });

  it('exige link ou PDF, e o banco também', async () => {
    expect(await criarItemDeTransparencia(A, AUTOR, item({ url: null }))).toEqual({ ok: false, erro: 'link-ou-arquivo' });
    expect(await criarItemDeTransparencia(A, AUTOR, item({ url: null, arquivoId: pdfDeB }))).toEqual({
      ok: false,
      erro: 'arquivo-inexistente',
    });
    await expect(
      obterPrismaPlataforma().itemTransparencia.create({ data: { orgaoId: A, categoria: 'OUTRAS', titulo: 'Sem nada' } }),
    ).rejects.toThrow(/item_transparencia_link_ou_arquivo/);
  });

  it('link externo guarda o formato e o tamanho só enquanto o link for o mesmo', async () => {
    const migrado = await obterPrismaPlataforma().itemTransparencia.create({
      data: { orgaoId: A, categoria: 'PESSOAL', titulo: 'Diárias', url: 'https://antigo.test/diarias.pdf', formato: 'PDF', bytes: 900 },
    });
    const dados = item({ titulo: 'Diárias pagas', url: 'https://antigo.test/diarias.pdf' });
    await atualizarItemDeTransparencia(A, AUTOR, migrado.id, dados);
    let salvo = await obterPrismaPlataforma().itemTransparencia.findUnique({ where: { id: migrado.id } });
    expect([salvo?.titulo, salvo?.formato, salvo?.bytes]).toEqual(['Diárias pagas', 'PDF', 900]);

    // Trocar o link por um PDF enviado: o link sai.
    await atualizarItemDeTransparencia(A, AUTOR, migrado.id, { ...dados, arquivoId: pdfDeA });
    salvo = await obterPrismaPlataforma().itemTransparencia.findUnique({ where: { id: migrado.id } });
    expect([salvo?.url, salvo?.formato, salvo?.arquivoId]).toEqual([null, null, pdfDeA]);
  });

  it('filtra por seção e não deixa outro órgão alterar nem excluir', async () => {
    const pessoal = await listarTransparenciaDoPainel(A, { categoria: 'PESSOAL' });
    expect(pessoal.itens.map((i) => i.titulo)).toEqual(['Diárias pagas']);
    expect((await listarTransparenciaDoPainel(A, { busca: 'fiscal' })).total).toBe(1);

    const id = pessoal.itens[0]?.id ?? '';
    expect(await atualizarItemDeTransparencia(B, AUTOR, id, item())).toEqual({ ok: false, erro: 'nao-encontrado' });
    expect(await excluirItemDeTransparencia(B, AUTOR, id)).toEqual({ ok: false, erro: 'nao-encontrado' });
    expect(await excluirItemDeTransparencia(A, AUTOR, id)).toEqual({ ok: true, id });
    expect((await ultimaAcao(A))?.acao).toBe('item_transparencia.excluido');
  });
});
