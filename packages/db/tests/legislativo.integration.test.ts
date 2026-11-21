import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  comOrgao,
  implantarOrgao,
  listarDocumentos,
  listarEventosEntre,
  listarProximosEventos,
  listarTransparencia,
  obterDocumento,
  obterFiltrosDeDocumentos,
  obterPrisma,
  obterPrismaPlataforma,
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
      { orgaoId: E, categoria: 'RECEITAS_E_DESPESAS', titulo: 'Portal da transparência', url: 'https://transparencia.test', publicado: true },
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
  it('lista os itens publicados na ordem das seções, com os arquivos mais novos primeiro', async () => {
    expect((await listarTransparencia(E)).map((i) => i.titulo)).toEqual([
      'Portal da transparência',
      'RGF do 2º quadrimestre',
      'RGF do 1º quadrimestre',
    ]);
  });

  it('outro órgão vê só os próprios itens', async () => {
    expect((await listarTransparencia(F)).map((i) => i.titulo)).toEqual(['Folha de outro órgão']);
  });
});
