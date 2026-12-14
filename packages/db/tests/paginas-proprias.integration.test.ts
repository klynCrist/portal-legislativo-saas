/**
 * Fase 8a: páginas próprias. O órgão cria páginas fora do ar, com endereço livre (menos os
 * das páginas prontas); publicar põe no ar com o título e o texto da busca; o endereço muda,
 * a página sai do ar e é excluída com as versões. A inicial não passa por nada disso, e um
 * órgão não vê as páginas do outro.
 */
import type { DadosDaPagina } from '@portal/blocos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  alterarEnderecoDaPagina,
  buscarPaginasProprias,
  comOrgao,
  criarPaginaPropria,
  excluirPaginaPropria,
  implantarOrgao,
  listarPaginasDoPainel,
  MAXIMO_DE_PAGINAS_PROPRIAS,
  obterPrisma,
  obterPrismaPlataforma,
  PAGINA_INICIAL,
  paginaNoConstrutor,
  paginaPublicada,
  paginasPropriasPublicadas,
  publicarPagina,
  salvarRascunhoDaPagina,
  termosDeBusca,
  tirarPaginaDoAr,
} from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-proprias-a';
const B = 'orgao-proprias-b';
/** Só para o teto de páginas: fica cheio sem atrapalhar as listas de A e B. */
const C = 'orgao-proprias-c';
const ADMIN: AutorDaAlteracao = { usuarioId: 'u-admin', nome: 'Administradora', email: 'admin@proprias.test', ip: null };

const comoVitrine = () => {
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
};
const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

const historia = (titulo: string): DadosDaPagina => ({
  root: { props: { titulo } },
  content: [
    {
      type: 'Texto',
      props: {
        id: 'texto-1',
        titulo: 'Fundação',
        texto: '<p>A Câmara foi instalada em <strong>1863</strong>, junto com a Vila de Poconé.</p>',
      },
    },
  ],
});

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '01'],
    [B, '02'],
    [C, '03'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.008/0001-${n}`, uf: 'MT', municipio: id });
  }
});

afterAll(async () => {
  comoPainel();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('páginas próprias: criação', () => {
  it('cria fora do ar e sem blocos; a lista do painel traz a inicial primeiro', async () => {
    comoPainel();
    expect(await criarPaginaPropria(A, ADMIN, { titulo: ' História da Câmara ', endereco: 'historia' })).toEqual({
      ok: true,
      endereco: 'historia',
    });

    const lista = await listarPaginasDoPainel(A);
    expect(lista.map((pagina) => pagina.slug)).toEqual([PAGINA_INICIAL, 'historia']);
    expect(lista[1]).toMatchObject({ titulo: 'História da Câmara', publicada: false, versoes: 0, rascunhoEm: null });

    const aberta = await paginaNoConstrutor(A, 'historia');
    expect(aberta).toMatchObject({ titulo: 'História da Câmara', publicada: false });
    expect(aberta?.publicado).toEqual({ root: { props: { titulo: 'História da Câmara' } }, content: [] });

    const registro = await comOrgao(A, (tx) => tx.auditoria.findFirst({ where: { acao: 'pagina.criada' } }));
    expect(registro?.resumo).toBe('Criou a página “História da Câmara” (/historia), ainda fora do ar');
  });

  it('recusa endereço de página pronta, fora do formato ou já usado, e título vazio', async () => {
    comoPainel();
    expect(await criarPaginaPropria(A, ADMIN, { titulo: 'Notícias', endereco: 'noticias' })).toMatchObject({
      ok: false,
      erro: 'endereco-invalido',
    });
    expect(await criarPaginaPropria(A, ADMIN, { titulo: 'História', endereco: 'História da Câmara' })).toMatchObject({
      ok: false,
      erro: 'endereco-invalido',
    });
    expect(await criarPaginaPropria(A, ADMIN, { titulo: 'Outra', endereco: 'historia' })).toEqual({ ok: false, erro: 'endereco-em-uso' });
    expect(await criarPaginaPropria(A, ADMIN, { titulo: '  ', endereco: 'sem-titulo' })).toMatchObject({ ok: false, erro: 'titulo-invalido' });
  });

  it('o banco recusa endereço fora do formato mesmo sem passar pelo painel', async () => {
    const p = obterPrismaPlataforma();
    await expect(
      p.pagina.create({
        data: { orgaoId: B, slug: 'Com Espaço', titulo: 'x', template: 'camara', templateVersao: 1, publicado: { root: { props: {} }, content: [] } },
      }),
    ).rejects.toThrow();
  });

  it('página própria que não existe não abre no construtor nem ganha rascunho', async () => {
    comoPainel();
    expect(await paginaNoConstrutor(A, 'nao-existe')).toBeNull();
    expect(await salvarRascunhoDaPagina(A, 'nao-existe', ADMIN, historia('X'), null)).toEqual({ ok: false, erro: 'nao-encontrado' });
    expect((await listarPaginasDoPainel(A)).map((pagina) => pagina.slug)).not.toContain('nao-existe');
  });
});

describe('páginas próprias: publicação e vitrine', () => {
  it('fora do ar, a vitrine não vê a página nem a acha na busca', async () => {
    comoVitrine();
    expect(await paginaPublicada(A, 'historia')).toBeNull();
    expect(await paginasPropriasPublicadas(A)).toEqual([]);
    expect(await buscarPaginasProprias(A, termosDeBusca('fundação'))).toEqual([]);
  });

  it('publicar põe no ar com o título do construtor e o texto da busca, sem marcações', async () => {
    comoPainel();
    const publicada = await publicarPagina(A, 'historia', ADMIN, historia('História da Câmara Municipal'), null);
    expect(publicada.ok).toBe(true);

    const [lista] = (await listarPaginasDoPainel(A)).filter((pagina) => pagina.slug === 'historia');
    expect(lista).toMatchObject({ titulo: 'História da Câmara Municipal', publicada: true, versoes: 1 });
    // No histórico, a página própria aparece pelo título e pelo endereço.
    const registro = await comOrgao(A, (tx) => tx.auditoria.findFirst({ where: { acao: 'pagina.publicada' }, orderBy: { criadoEm: 'desc' } }));
    expect(registro?.resumo).toBe('Publicou a página “História da Câmara Municipal” (/historia, 1 bloco)');

    comoVitrine();
    expect((await paginaPublicada(A, 'historia'))?.titulo).toBe('História da Câmara Municipal');
    expect(await paginasPropriasPublicadas(A)).toEqual([{ slug: 'historia', titulo: 'História da Câmara Municipal' }]);
    // Sem acento e com o texto do bloco; "strong" não está no texto.
    expect(await buscarPaginasProprias(A, termosDeBusca('vila de pocone 1863'))).toEqual([
      { slug: 'historia', titulo: 'História da Câmara Municipal' },
    ]);
    expect(await buscarPaginasProprias(A, termosDeBusca('strong'))).toEqual([]);
    // A inicial nunca entra na lista nem na busca de páginas próprias.
    expect((await paginasPropriasPublicadas(A)).map((pagina) => pagina.slug)).not.toContain(PAGINA_INICIAL);
  });

  it('o outro órgão não vê a página e pode usar o mesmo endereço', async () => {
    comoVitrine();
    expect(await paginaPublicada(B, 'historia')).toBeNull();
    expect(await buscarPaginasProprias(B, termosDeBusca('fundação'))).toEqual([]);

    comoPainel();
    expect(await criarPaginaPropria(B, ADMIN, { titulo: 'História', endereco: 'historia' })).toEqual({ ok: true, endereco: 'historia' });
    expect((await listarPaginasDoPainel(A)).filter((pagina) => pagina.slug === 'historia')).toHaveLength(1);
  });
});

describe('páginas próprias: endereço, fora do ar e exclusão', () => {
  it('muda o endereço: a vitrine passa a achar no novo, e não no antigo', async () => {
    comoPainel();
    expect(await alterarEnderecoDaPagina(A, ADMIN, 'historia', 'historia-da-camara')).toEqual({ ok: true, endereco: 'historia-da-camara' });
    expect(await alterarEnderecoDaPagina(A, ADMIN, 'historia-da-camara', 'agenda')).toMatchObject({ ok: false, erro: 'endereco-invalido' });

    comoVitrine();
    expect(await paginaPublicada(A, 'historia')).toBeNull();
    expect((await paginaPublicada(A, 'historia-da-camara'))?.titulo).toBe('História da Câmara Municipal');
  });

  it('tirar do ar esconde a página; publicar de novo a põe de volta', async () => {
    comoPainel();
    expect(await tirarPaginaDoAr(A, ADMIN, 'historia-da-camara')).toBe(true);
    expect(await tirarPaginaDoAr(A, ADMIN, 'historia-da-camara')).toBe(false);

    comoVitrine();
    expect(await paginaPublicada(A, 'historia-da-camara')).toBeNull();
    expect(await buscarPaginasProprias(A, termosDeBusca('1863'))).toEqual([]);

    comoPainel();
    expect((await publicarPagina(A, 'historia-da-camara', ADMIN, historia('História da Câmara Municipal'), null)).ok).toBe(true);
    comoVitrine();
    expect(await paginaPublicada(A, 'historia-da-camara')).not.toBeNull();
  });

  it('a inicial não muda de endereço, não sai do ar e não é excluída', async () => {
    comoPainel();
    expect(await alterarEnderecoDaPagina(A, ADMIN, PAGINA_INICIAL, 'outra-inicial')).toEqual({ ok: false, erro: 'nao-encontrada' });
    expect(await tirarPaginaDoAr(A, ADMIN, PAGINA_INICIAL)).toBe(false);
    expect(await excluirPaginaPropria(A, ADMIN, PAGINA_INICIAL)).toBe(false);
    // Nem gravando direto no banco: o gatilho recusa outro endereço e tirar do ar.
    const daInicial = { orgaoId_slug: { orgaoId: A, slug: PAGINA_INICIAL } };
    await expect(comOrgao(A, (tx) => tx.pagina.update({ where: daInicial, data: { slug: 'outra-inicial' } }))).rejects.toThrow(
      /inicial não muda de endereço/,
    );
    await expect(comOrgao(A, (tx) => tx.pagina.update({ where: daInicial, data: { publicada: false } }))).rejects.toThrow(
      /inicial não muda de endereço/,
    );
    // Publicar a inicial continua (ela fica no ar).
    expect((await publicarPagina(A, PAGINA_INICIAL, ADMIN, historia('Página inicial'), null)).ok).toBe(true);
    comoVitrine();
    expect(await paginaPublicada(A, PAGINA_INICIAL)).not.toBeNull();
  });

  it('excluir leva a página e as versões, e a página inteira fica no histórico', async () => {
    comoPainel();
    const id = (await comOrgao(A, (tx) => tx.pagina.findUnique({ where: { orgaoId_slug: { orgaoId: A, slug: 'historia-da-camara' } } })))?.id;
    expect(id).toBeTruthy();
    expect(await excluirPaginaPropria(A, ADMIN, 'historia-da-camara')).toBe(true);
    expect(await excluirPaginaPropria(A, ADMIN, 'historia-da-camara')).toBe(false);

    const versoes = await obterPrismaPlataforma().paginaVersao.count({ where: { paginaId: id } });
    expect(versoes).toBe(0);
    const registro = await comOrgao(A, (tx) => tx.auditoria.findFirst({ where: { acao: 'pagina.excluida' } }));
    expect(registro?.antes).toMatchObject({ endereco: 'historia-da-camara', titulo: 'História da Câmara Municipal', publicada: true });

    comoVitrine();
    expect(await paginaPublicada(A, 'historia-da-camara')).toBeNull();
  });

  it(`cria até ${MAXIMO_DE_PAGINAS_PROPRIAS} páginas próprias por órgão`, async () => {
    const config = await obterPrismaPlataforma().orgaoConfig.findUniqueOrThrow({ where: { orgaoId: C } });
    await obterPrismaPlataforma().pagina.createMany({
      data: Array.from({ length: MAXIMO_DE_PAGINAS_PROPRIAS - 1 }, (_, n) => ({
        orgaoId: C,
        slug: `pagina-${n + 1}`,
        titulo: `Página ${n + 1}`,
        template: config.template,
        templateVersao: config.templateVersao,
        publicado: { root: { props: { titulo: `Página ${n + 1}` } }, content: [] },
        publicada: false,
      })),
    });
    comoPainel();
    expect(await criarPaginaPropria(C, ADMIN, { titulo: 'A última', endereco: 'a-ultima' })).toEqual({ ok: true, endereco: 'a-ultima' });
    expect(await criarPaginaPropria(C, ADMIN, { titulo: 'Uma a mais', endereco: 'uma-a-mais' })).toMatchObject({ ok: false, erro: 'limite' });
  });

  it('o órgão não exclui a página do outro', async () => {
    comoPainel();
    expect(await excluirPaginaPropria(A, ADMIN, 'historia')).toBe(false);
    expect((await listarPaginasDoPainel(B)).map((pagina) => pagina.slug)).toContain('historia');
  });
});
