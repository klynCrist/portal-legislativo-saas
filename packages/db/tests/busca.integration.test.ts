import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  buscar,
  comOrgao,
  implantarOrgao,
  obterNoticiaPublicada,
  obterPrisma,
  obterPrismaPlataforma,
  TEMPO_DA_CONSULTA_MS,
  TEMPO_DA_TRANSACAO_MS,
  termosDeBusca,
} from '../src';

const G = 'orgao-busca-g';
const H = 'orgao-busca-h';
const DIA = 24 * 60 * 60 * 1000;

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [G, '51'],
    [H, '52'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }

  const agora = Date.now();
  await p.noticia.createMany({
    data: [
      { orgaoId: G, titulo: 'Sessão aprova o orçamento', slug: 'a', conteudo: '.', status: 'PUBLICADA', publicadaEm: new Date(agora - DIA) },
      { orgaoId: G, titulo: 'Câmara recebe estudantes', slug: 'b', conteudo: '<p>Visita sobre o <strong>ORÇAMENTO</strong> &amp; a cidade, com <a href="/sobre">a Câmara</a>.</p>', status: 'PUBLICADA', publicadaEm: new Date(agora - 2 * DIA) },
      { orgaoId: G, titulo: 'Orçamento participativo', slug: 'c', conteudo: '.', status: 'PUBLICADA', publicadaEm: new Date(agora - 3 * DIA) },
      { orgaoId: G, titulo: 'Rascunho sobre orçamento', slug: 'd', conteudo: '.', status: 'RASCUNHO' },
      { orgaoId: G, titulo: 'Orçamento (agendada)', slug: 'e', conteudo: '.', status: 'PUBLICADA', publicadaEm: new Date(agora + DIA) },
      { orgaoId: H, titulo: 'Orçamento de outro órgão', slug: 'a', conteudo: '.', status: 'PUBLICADA', publicadaEm: new Date(agora - DIA) },
    ],
  });
  await p.vereador.createMany({
    data: [
      { orgaoId: G, nome: 'José Conceição', slug: 'jose', partido: 'Partido A' },
      { orgaoId: G, nome: 'Antônio Fora do Mandato', slug: 'antonio', ativo: false },
    ],
  });
  await p.comissao.createMany({
    data: [
      { orgaoId: G, nome: 'Finanças e Orçamento', slug: 'financas' },
      { orgaoId: G, nome: 'Orçamento (extinta)', slug: 'extinta', ativa: false },
    ],
  });
  await p.evento.createMany({
    data: [
      { orgaoId: G, titulo: 'Audiência do orçamento', inicio: new Date(agora + 7 * DIA), publicado: true },
      { orgaoId: G, titulo: 'Reunião sobre orçamento', inicio: new Date(agora + 8 * DIA) },
    ],
  });
  const lei = await p.tipoDocumento.create({ data: { orgaoId: G, nome: 'Lei Ordinária', slug: 'lei-ordinaria' } });
  await p.documentoLegislativo.create({
    data: { orgaoId: G, tipoId: lei.id, numero: 100, ano: 2026, ementa: 'Dispõe sobre o orçamento.', data: new Date('2026-01-10'), publicado: true },
  });
  await p.itemTransparencia.createMany({
    data: [
      { orgaoId: G, categoria: 'LICITACOES_E_CONTRATOS', titulo: 'Portal de compras', url: 'https://compras.test', publicado: true },
      { orgaoId: G, categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS', titulo: 'Relatório do orçamento', url: 'https://a.test/r.pdf', formato: 'PDF', publicado: true },
    ],
  });
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

const totais = (resultados: Awaited<ReturnType<typeof buscar>>) =>
  Object.fromEntries(Object.entries(resultados).map(([secao, r]) => [secao, r.total]));

describe('busca da vitrine', () => {
  it('acha em todas as seções sem diferenciar maiúsculas nem acentos, só o que é público e do órgão', async () => {
    const resultados = await buscar(G, termosDeBusca('ORCAMENTO'));
    expect(totais(resultados)).toEqual({
      noticias: 3,
      documentos: 1,
      agenda: 1,
      vereadores: 0,
      comissoes: 1,
      transparencia: 1,
    });
    expect(resultados.noticias?.itens.map((n) => n.slug)).toEqual(['a', 'b', 'c']);
  });

  it('exige todos os termos', async () => {
    expect((await buscar(G, termosDeBusca('sessão orçamento'))).noticias?.total).toBe(1);
    expect((await buscar(G, termosDeBusca('sessão inexistente'))).noticias?.total).toBe(0);
  });

  it('acento no termo ou no texto dá no mesmo', async () => {
    for (const busca of ['conceição', 'CONCEICAO', 'jose']) {
      expect((await buscar(G, termosDeBusca(busca))).vereadores?.itens.map((v) => v.nome)).toEqual(['José Conceição']);
    }
  });

  it('na transparência, o nome da seção também conta', async () => {
    expect((await buscar(G, termosDeBusca('licitações'))).transparencia?.itens.map((i) => i.titulo)).toEqual([
      'Portal de compras',
    ]);
  });

  it('pagina uma seção só', async () => {
    const pagina2 = await buscar(G, termosDeBusca('orçamento'), ['noticias'], 2, 2);
    expect(Object.keys(pagina2)).toEqual(['noticias']);
    expect(pagina2.noticias).toEqual({ total: 3, itens: [expect.objectContaining({ slug: 'c' })] });
  });

  it('no texto rico da notícia, acha as palavras e não as marcações', async () => {
    const noticias = async (busca: string) => (await buscar(G, termosDeBusca(busca), ['noticias'])).noticias?.itens.map((n) => n.slug);
    expect(await noticias('cidade câmara')).toEqual(['b']);
    for (const marcacao of ['strong', 'href', 'sobre amp']) expect(await noticias(marcacao), marcacao).toEqual([]);
  });

  it('busca sem termos não consulta nada', async () => {
    expect(await buscar(G, [])).toEqual({});
  });
});

describe('texto de busca da notícia (gatilho no banco)', () => {
  const noticias = async (busca: string) => (await buscar(H, termosDeBusca(busca), ['noticias'])).noticias?.itens.map((n) => n.slug);

  it('a notícia editada passa a ser achada pelo texto novo, e não pelo antigo', async () => {
    const p = obterPrismaPlataforma();
    const criada = await p.noticia.create({
      data: { orgaoId: H, titulo: 'Nota', slug: 'editada', conteudo: '<p>Texto sobre <em>pavimentação</em>.</p>', status: 'PUBLICADA', publicadaEm: new Date(Date.now() - DIA) },
    });
    expect(await noticias('pavimentacao')).toEqual(['editada']);

    await p.noticia.update({ where: { id: criada.id }, data: { conteudo: '<p>Agora sobre <strong>iluminação</strong> pública.</p>' } });
    expect(await noticias('iluminacao publica')).toEqual(['editada']);
    expect(await noticias('pavimentacao')).toEqual([]);
  });

  it('o valor mandado para a coluna não vale: o banco refaz a partir do texto', async () => {
    const p = obterPrismaPlataforma();
    await p.noticia.create({
      data: { orgaoId: H, titulo: 'Outra nota', slug: 'forjada', conteudo: 'Conteúdo comum.', textoNormalizado: 'palavra escondida', status: 'PUBLICADA', publicadaEm: new Date(Date.now() - DIA) },
    });
    expect(await noticias('escondida')).toEqual([]);
    expect(await noticias('conteudo comum')).toEqual(['forjada']);
  });

  it('a leitura da notícia na vitrine não traz o texto de busca', async () => {
    const noticia = await obterNoticiaPublicada(H, 'forjada');
    expect(noticia?.titulo).toBe('Outra nota');
    expect(noticia).not.toHaveProperty('textoNormalizado');
  });
});

describe('teto de tempo das consultas', () => {
  it('dentro de comOrgao, o banco cancela a consulta que passa do teto (e a conexão volta ao pool)', async () => {
    const inicio = Date.now();
    await expect(comOrgao(G, (tx) => tx.$queryRaw`SELECT pg_sleep(${(TEMPO_DA_CONSULTA_MS + 500) / 1000})`)).rejects.toThrow(
      /statement timeout|57014/i,
    );
    expect(Date.now() - inicio).toBeLessThan(TEMPO_DA_TRANSACAO_MS);
    // O teto é da transação: fora dela, a conexão volta ao padrão do papel.
    expect(await obterPrisma().$queryRaw<{ statement_timeout: string }[]>`SHOW statement_timeout`).toEqual([{ statement_timeout: '0' }]);
    expect(await comOrgao(G, (tx) => tx.$queryRaw<{ statement_timeout: string }[]>`SHOW statement_timeout`)).toEqual([
      { statement_timeout: '4s' },
    ]);
  });
});
