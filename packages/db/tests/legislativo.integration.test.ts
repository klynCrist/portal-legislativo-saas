import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  anosDaSecaoDaTransparencia,
  comOrgao,
  implantarOrgao,
  listarDocumentos,
  listarEventosEntre,
  listarItensDaTransparencia,
  listarProximosEventos,
  obterDocumento,
  obterFiltrosDeDocumentos,
  obterPrisma,
  obterPrismaPlataforma,
  secoesPublicadasDaTransparencia,
  termosDeBusca,
} from '../src';

const E = 'orgao-legislativo-e';
const F = 'orgao-legislativo-f';

// Fuso de MT (UTC-4): meia-noite local de 1º/11 e de 1º/12 de 2026.
const INICIO_DE_NOVEMBRO = new Date('2026-11-01T04:00:00Z');
const INICIO_DE_DEZEMBRO = new Date('2026-12-01T04:00:00Z');

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [E, '41'],
    [F, '42'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }

  await p.evento.createMany({
    data: [
      { orgaoId: E, titulo: 'Exposição de arte', inicio: new Date('2026-10-30T12:00:00Z'), fim: new Date('2026-11-02T21:00:00Z'), publicado: true },
      { orgaoId: E, titulo: 'Sessão ordinária', tipo: 'Sessão Ordinária', inicio: new Date('2026-11-03T13:00:00Z'), publicado: true },
      { orgaoId: E, titulo: 'Audiência pública', inicio: new Date('2026-11-10T22:00:00Z'), fim: new Date('2026-11-11T00:30:00Z'), publicado: true },
      { orgaoId: E, titulo: 'Fim de outubro (horário local)', inicio: new Date('2026-11-01T03:30:00Z'), publicado: true },
      { orgaoId: E, titulo: 'Evento não publicado', inicio: new Date('2026-11-05T13:00:00Z') },
      { orgaoId: E, titulo: 'Sessão de dezembro', inicio: new Date('2026-12-01T13:00:00Z'), publicado: true },
      { orgaoId: F, titulo: 'Evento de outro órgão', inicio: new Date('2026-11-03T13:00:00Z'), publicado: true },
    ],
  });

  const [lei, requerimento, mocao, leiDeF] = await Promise.all([
    p.tipoDocumento.create({ data: { orgaoId: E, nome: 'Lei Ordinária', slug: 'lei-ordinaria', ordem: 1 } }),
    p.tipoDocumento.create({ data: { orgaoId: E, nome: 'Requerimento', slug: 'requerimento', ordem: 2 } }),
    p.tipoDocumento.create({ data: { orgaoId: E, nome: 'Moção', slug: 'mocao', ordem: 3 } }),
    p.tipoDocumento.create({ data: { orgaoId: F, nome: 'Lei Ordinária', slug: 'lei-ordinaria' } }),
  ]);
  await p.documentoLegislativo.createMany({
    data: [
      {
        orgaoId: E,
        tipoId: lei.id,
        numero: 4520,
        ano: 2025,
        ementa: 'Estima a receita e fixa a despesa do Orçamento de 2026.',
        data: new Date('2025-12-20'),
        situacao: 'Sancionada',
        publicado: true,
      },
      {
        orgaoId: E,
        tipoId: lei.id,
        numero: 4521,
        ano: 2026,
        ementa: 'Institui a Semana Municipal da Acessibilidade.',
        data: new Date('2026-03-15'),
        autoria: 'Ver. Ana',
        publicado: true,
      },
      {
        orgaoId: E,
        tipoId: requerimento.id,
        numero: 12,
        ano: 2026,
        ementa: 'Solicita informações sobre a merenda escolar.',
        data: new Date('2026-04-02'),
        publicado: true,
      },
      { orgaoId: E, tipoId: requerimento.id, numero: 13, ano: 2026, ementa: 'Ainda não publicado.', data: new Date('2026-04-03') },
      { orgaoId: E, tipoId: mocao.id, numero: 1, ano: 2026, ementa: 'Moção não publicada.', data: new Date('2026-05-01') },
      {
        orgaoId: F,
        tipoId: leiDeF.id,
        numero: 4520,
        ano: 2025,
        ementa: 'Orçamento de outro órgão.',
        data: new Date('2025-12-20'),
        publicado: true,
      },
    ],
  });

  await p.itemTransparencia.createMany({
    data: [
      {
        orgaoId: E,
        categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS',
        titulo: 'RGF do 1º quadrimestre',
        url: 'https://arquivos.test/rgf-1.pdf',
        formato: 'PDF',
        bytes: 1000,
        data: new Date('2026-05-30'),
        publicado: true,
      },
      {
        orgaoId: E,
        categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS',
        titulo: 'RGF do 2º quadrimestre',
        url: 'https://arquivos.test/rgf-2.pdf',
        formato: 'PDF',
        bytes: 2000,
        data: new Date('2026-09-30'),
        publicado: true,
      },
      // Sem data, o ano sai do título ou da referência (conteúdo migrado); sem ano nenhum, vai para o fim.
      { orgaoId: E, categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS', titulo: 'Parecer do controle interno', url: 'https://arquivos.test/p.pdf', publicado: true },
      { orgaoId: E, categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS', titulo: 'Balanço geral', referencia: 'Exercício de 2024', url: 'https://arquivos.test/b.pdf', publicado: true },
      { orgaoId: E, categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS', titulo: 'Relatório de gestão fiscal', referencia: '2º quadrimestre de 2025', url: 'https://arquivos.test/r.pdf', publicado: true },
      { orgaoId: E, categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS', titulo: 'RGF do 3º quadrimestre de 2025', url: 'https://arquivos.test/rgf-3.pdf', publicado: true },
      { orgaoId: E, categoria: 'RECEITAS_E_DESPESAS', titulo: 'Portal da transparência', url: 'https://transparencia.test', publicado: true },
      // A ordem escolhida no painel vem antes da data: 1 fica depois de 0, mesmo sendo mais recente.
      { orgaoId: E, categoria: 'RECEITAS_E_DESPESAS', titulo: 'Execução orçamentária de 2026', url: 'https://execucao.test', ordem: 1, publicado: true },
      { orgaoId: E, categoria: 'PESSOAL', titulo: 'Folha (não publicada)', url: 'https://folha.test' },
      { orgaoId: F, categoria: 'PESSOAL', titulo: 'Folha de outro órgão', url: 'https://folha-f.test', publicado: true },
    ],
  });
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('agenda', () => {
  it('lista os eventos publicados que tocam o mês, inclusive o que começou no mês anterior', async () => {
    const eventos = await listarEventosEntre(E, INICIO_DE_NOVEMBRO, INICIO_DE_DEZEMBRO);
    expect(eventos.map((e) => e.titulo)).toEqual(['Exposição de arte', 'Sessão ordinária', 'Audiência pública']);
    expect(eventos[1]?.inicio.toISOString()).toBe('2026-11-03T13:00:00.000Z');
  });

  it('próximos eventos incluem o que ainda está acontecendo e os de hoje', async () => {
    const aPartirDoDia10 = await listarProximosEventos(E, new Date('2026-11-10T04:00:00Z'), 5);
    expect(aPartirDoDia10.map((e) => e.titulo)).toEqual(['Audiência pública', 'Sessão de dezembro']);

    const aPartirDoDia2 = await listarProximosEventos(E, new Date('2026-11-02T04:00:00Z'), 2);
    expect(aPartirDoDia2.map((e) => e.titulo)).toEqual(['Exposição de arte', 'Sessão ordinária']);
  });

  it('outro órgão vê só a própria agenda', async () => {
    const eventos = await listarEventosEntre(F, INICIO_DE_NOVEMBRO, INICIO_DE_DEZEMBRO);
    expect(eventos.map((e) => e.titulo)).toEqual(['Evento de outro órgão']);
  });

  it('o painel grava só na agenda do próprio órgão (Fase 4c): o RLS barra a dos outros', async () => {
    await expect(
      comOrgao(E, (tx) => tx.evento.create({ data: { orgaoId: F, titulo: 'x', inicio: new Date() } })),
    ).rejects.toThrow(/row-level security/);
  });
});

describe('documentos legislativos', () => {
  it('lista os publicados do mais recente para o mais antigo, com a data civil certa', async () => {
    const { itens, total } = await listarDocumentos(E, {});
    expect(itens.map((d) => `${d.tipo} ${d.numero}/${d.ano}`)).toEqual([
      'Requerimento 12/2026',
      'Lei Ordinária 4521/2026',
      'Lei Ordinária 4520/2025',
    ]);
    expect(total).toBe(3);
    expect(itens[0]?.data.toISOString().slice(0, 10)).toBe('2026-04-02');
  });

  it('filtra por tipo, por ano e por número ou palavra, sem diferenciar acentos', async () => {
    const numeros = async (filtros: Parameters<typeof listarDocumentos>[1]) =>
      (await listarDocumentos(E, filtros)).itens.map((d) => d.numero);

    expect(await numeros({ tipo: 'lei-ordinaria' })).toEqual([4521, 4520]);
    expect(await numeros({ ano: 2025 })).toEqual([4520]);
    expect(await numeros({ termos: termosDeBusca('orcamento') })).toEqual([4520]);
    expect(await numeros({ termos: termosDeBusca('Lei nº 4.520/2025') })).toEqual([4520]);
    expect(await numeros({ termos: termosDeBusca('MERENDA escolar') })).toEqual([12]);
    expect(await numeros({ termos: termosDeBusca('sancionada') })).toEqual([4520]);
    expect(await numeros({ tipo: 'requerimento', termos: termosDeBusca('acessibilidade') })).toEqual([]);
  });

  it('pagina e conta certo mesmo numa página além do fim', async () => {
    const pagina2 = await listarDocumentos(E, {}, 2, 2);
    expect(pagina2.itens.map((d) => d.numero)).toEqual([4520]);
    expect(pagina2.totalDePaginas).toBe(2);

    const alemDoFim = await listarDocumentos(E, {}, 5, 2);
    expect(alemDoFim.itens).toEqual([]);
    expect(alemDoFim.total).toBe(3);
  });

  it('os filtros só oferecem tipos e anos com documento publicado', async () => {
    expect(await obterFiltrosDeDocumentos(E)).toEqual({
      tipos: [
        { nome: 'Lei Ordinária', slug: 'lei-ordinaria' },
        { nome: 'Requerimento', slug: 'requerimento' },
      ],
      anos: [2026, 2025],
    });
  });

  it('abre o documento pelo tipo, ano e número; o não publicado não abre', async () => {
    expect((await obterDocumento(E, 'lei-ordinaria', 2025, 4520))?.situacao).toBe('Sancionada');
    expect(await obterDocumento(E, 'requerimento', 2026, 13)).toBeNull();
    expect((await obterDocumento(F, 'lei-ordinaria', 2025, 4520))?.ementa).toBe('Orçamento de outro órgão.');
  });
});

describe('transparência', () => {
  const PLANEJAMENTO = 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS';
  const titulos = (resultado: Awaited<ReturnType<typeof listarItensDaTransparencia>>) => resultado.itens.map((i) => i.titulo);

  it('lista as seções com item publicado, na ordem da página, com o total e a data mais recente', async () => {
    expect(await secoesPublicadasDaTransparencia(E)).toEqual([
      { categoria: 'RECEITAS_E_DESPESAS', total: 2, ultimaPublicacao: null },
      { categoria: PLANEJAMENTO, total: 6, ultimaPublicacao: new Date('2026-09-30') },
    ]);
  });

  it('lista os itens da seção dos mais recentes aos mais antigos, pelo ano da data, da referência ou do título', async () => {
    const resultado = await listarItensDaTransparencia(E, PLANEJAMENTO);
    expect(titulos(resultado)).toEqual([
      'RGF do 2º quadrimestre',
      'RGF do 1º quadrimestre',
      // No mesmo ano sem data, o título de trás para a frente.
      'RGF do 3º quadrimestre de 2025',
      'Relatório de gestão fiscal',
      'Balanço geral',
      'Parecer do controle interno',
    ]);
    expect(resultado.itens[0]).toMatchObject({ formato: 'PDF', bytes: 2000, data: new Date('2026-09-30'), arquivo: null });
    expect(titulos(await listarItensDaTransparencia(E, 'RECEITAS_E_DESPESAS'))).toEqual([
      'Portal da transparência',
      'Execução orçamentária de 2026',
    ]);
  });

  it('pagina sem repetir nem pular itens e conta certo numa página além do fim', async () => {
    const paginas = await Promise.all([1, 2, 3].map((pagina) => listarItensDaTransparencia(E, PLANEJAMENTO, {}, pagina, 2)));
    expect(paginas.flatMap(titulos)).toEqual(titulos(await listarItensDaTransparencia(E, PLANEJAMENTO)));
    expect(paginas[0]).toMatchObject({ total: 6, totalDePaginas: 3 });

    const alemDoFim = await listarItensDaTransparencia(E, PLANEJAMENTO, {}, 9, 2);
    expect(alemDoFim).toMatchObject({ itens: [], total: 6, pagina: 9 });
  });

  it('filtra por ano e por palavra; o filtro só oferece os anos que têm item', async () => {
    expect(titulos(await listarItensDaTransparencia(E, PLANEJAMENTO, { ano: 2025 }))).toEqual([
      'RGF do 3º quadrimestre de 2025',
      'Relatório de gestão fiscal',
    ]);
    expect(titulos(await listarItensDaTransparencia(E, PLANEJAMENTO, { termos: termosDeBusca('gestao fiscal') }))).toEqual([
      'Relatório de gestão fiscal',
    ]);
    // A palavra também acha a referência e o ano do item.
    expect(titulos(await listarItensDaTransparencia(E, PLANEJAMENTO, { termos: termosDeBusca('2024') }))).toEqual(['Balanço geral']);
    expect((await listarItensDaTransparencia(E, PLANEJAMENTO, { ano: 2026, termos: termosDeBusca('quadrimestre') })).total).toBe(2);
    expect(await anosDaSecaoDaTransparencia(E, PLANEJAMENTO)).toEqual([2026, 2025, 2024]);
  });

  it('item não publicado não aparece', async () => {
    expect((await listarItensDaTransparencia(E, 'PESSOAL')).total).toBe(0);
    expect(await anosDaSecaoDaTransparencia(E, 'PESSOAL')).toEqual([]);
  });

  it('outro órgão vê só os próprios itens', async () => {
    expect(await secoesPublicadasDaTransparencia(F)).toEqual([{ categoria: 'PESSOAL', total: 1, ultimaPublicacao: null }]);
    expect(titulos(await listarItensDaTransparencia(F, 'PESSOAL'))).toEqual(['Folha de outro órgão']);
    expect((await listarItensDaTransparencia(F, PLANEJAMENTO)).total).toBe(0);
  });
});
