/**
 * Fase 6b: construtor. O rascunho é salvo sem passar por cima do de outra pessoa; a
 * publicação troca o que a vitrine mostra e grava uma versão; versões voltam como
 * rascunho; tudo dentro do órgão, e as versões ficam fora do alcance da vitrine.
 */
import { type DadosDaPagina, PAGINA_INICIAL_CAMARA_V1 } from '@portal/blocos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  comOrgao,
  descartarRascunhoDaPagina,
  implantarOrgao,
  listarVersoesDaPagina,
  obterPrisma,
  obterPrismaPlataforma,
  PAGINA_INICIAL,
  paginaNoConstrutor,
  paginaPublicada,
  publicarPagina,
  restaurarVersaoDaPagina,
  salvarRascunhoDaPagina,
} from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-construtor-a';
const B = 'orgao-construtor-b';
const EDITORA: AutorDaAlteracao = { usuarioId: 'u-editora', nome: 'Editora da Câmara', email: 'editora@construtor.test', ip: null };
const ADMIN: AutorDaAlteracao = { usuarioId: 'u-admin', nome: 'Administradora', email: 'admin@construtor.test', ip: null };

const comoVitrine = () => {
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
};
const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

const pagina = (texto: string): DadosDaPagina => ({
  root: { props: { titulo: 'Página inicial' } },
  content: [{ type: 'Texto', props: { id: 'texto-1', titulo: 'Aviso', texto } }],
});

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '65'],
    [B, '66'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  // A foi implantado antes da Fase 6: sem página própria, a vitrine mostra a padrão.
  await p.pagina.deleteMany({ where: { orgaoId: A } });
});

afterAll(async () => {
  comoPainel();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('construtor: rascunho', () => {
  it('órgão sem página: o construtor abre a padrão, e o primeiro rascunho cria a página sem mudar a vitrine', async () => {
    comoPainel();
    const aberta = await paginaNoConstrutor(A, PAGINA_INICIAL);
    expect(aberta).toMatchObject({ publicado: PAGINA_INICIAL_CAMARA_V1, publicadaEm: null, rascunho: null, rascunhoEm: null });

    const salvo = await salvarRascunhoDaPagina(A, PAGINA_INICIAL, EDITORA, pagina('Primeira versão.'), null);
    expect(salvo.ok).toBe(true);

    const depois = await paginaNoConstrutor(A, PAGINA_INICIAL);
    expect(depois?.rascunho).toEqual(pagina('Primeira versão.'));
    expect(depois?.rascunhoPor).toBe('Editora da Câmara');
    expect(depois?.publicadaEm).not.toBeNull();

    comoVitrine();
    expect((await paginaPublicada(A, PAGINA_INICIAL))?.publicado).toEqual(PAGINA_INICIAL_CAMARA_V1);
  });

  it('não grava por cima do rascunho que outra pessoa salvou depois', async () => {
    comoPainel();
    const aberta = await paginaNoConstrutor(A, PAGINA_INICIAL);
    const visto = aberta?.rascunhoEm ?? null;

    const primeira = await salvarRascunhoDaPagina(A, PAGINA_INICIAL, ADMIN, pagina('Da administradora.'), visto);
    expect(primeira.ok).toBe(true);

    // A editora ainda estava com o rascunho antigo aberto.
    const atrasada = await salvarRascunhoDaPagina(A, PAGINA_INICIAL, EDITORA, pagina('Da editora.'), visto);
    expect(atrasada).toMatchObject({ ok: false, erro: 'conflito', rascunhoPor: 'Administradora' });
    expect((await paginaNoConstrutor(A, PAGINA_INICIAL))?.rascunho).toEqual(pagina('Da administradora.'));

    // Com o instante certo, grava.
    if (!primeira.ok) throw new Error('rascunho não salvo');
    expect((await salvarRascunhoDaPagina(A, PAGINA_INICIAL, EDITORA, pagina('Da editora, agora sim.'), primeira.rascunhoEm)).ok).toBe(true);
  });
});

describe('construtor: publicação e versões', () => {
  it('publica: a vitrine troca, o rascunho sai, uma versão é gravada e o histórico registra', async () => {
    comoPainel();
    const aberta = await paginaNoConstrutor(A, PAGINA_INICIAL);
    expect(await publicarPagina(A, PAGINA_INICIAL, ADMIN, pagina('Publicada.'), null)).toMatchObject({ ok: false, erro: 'conflito' });

    const publicada = await publicarPagina(A, PAGINA_INICIAL, ADMIN, pagina('Publicada.'), aberta?.rascunhoEm ?? null);
    expect(publicada.ok).toBe(true);

    const depois = await paginaNoConstrutor(A, PAGINA_INICIAL);
    expect(depois).toMatchObject({ publicado: pagina('Publicada.'), rascunho: null, rascunhoEm: null, rascunhoPor: null });

    const versoes = await listarVersoesDaPagina(A, PAGINA_INICIAL);
    expect(versoes).toHaveLength(1);
    expect(versoes[0]).toMatchObject({ publicadaPor: 'Administradora', blocos: 1 });

    const registro = await comOrgao(A, (tx) => tx.auditoria.findFirst({ where: { acao: 'pagina.publicada' } }));
    expect(registro?.resumo).toBe('Publicou a página inicial (1 bloco)');
    expect(registro?.usuarioNome).toBe('Administradora');

    comoVitrine();
    expect((await paginaPublicada(A, PAGINA_INICIAL))?.publicado).toEqual(pagina('Publicada.'));
  });

  it('a versão volta como rascunho, sem mexer no publicado; a de outro órgão não aparece', async () => {
    comoPainel();
    await publicarPagina(A, PAGINA_INICIAL, ADMIN, pagina('Segunda publicação.'), null);
    const [maisRecente, primeira] = await listarVersoesDaPagina(A, PAGINA_INICIAL);
    expect(maisRecente).toBeDefined();
    if (!primeira) throw new Error('versão não listada');

    expect((await restaurarVersaoDaPagina(A, PAGINA_INICIAL, primeira.id, EDITORA)).ok).toBe(true);
    const depois = await paginaNoConstrutor(A, PAGINA_INICIAL);
    expect(depois).toMatchObject({ rascunho: pagina('Publicada.'), publicado: pagina('Segunda publicação.'), rascunhoPor: 'Editora da Câmara' });

    expect(await restaurarVersaoDaPagina(B, PAGINA_INICIAL, primeira.id, EDITORA)).toEqual({ ok: false, erro: 'nao-encontrada' });
    expect(await listarVersoesDaPagina(B, PAGINA_INICIAL)).toEqual([]);
  });

  it('descartar o rascunho volta ao publicado e fica no histórico', async () => {
    comoPainel();
    await descartarRascunhoDaPagina(A, PAGINA_INICIAL, EDITORA);
    expect(await paginaNoConstrutor(A, PAGINA_INICIAL)).toMatchObject({ rascunho: null, publicado: pagina('Segunda publicação.') });
    const registro = await comOrgao(A, (tx) => tx.auditoria.findFirst({ where: { acao: 'pagina.rascunho_descartado' } }));
    expect(registro?.resumo).toBe('Descartou o rascunho da página inicial');
  });

  it('versão não muda nem some, e a vitrine não lê versões nem quem salvou o rascunho', async () => {
    comoPainel();
    await expect(comOrgao(A, (tx) => tx.paginaVersao.updateMany({ data: { publicadaPor: 'outra pessoa' } }))).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.paginaVersao.deleteMany())).rejects.toThrow(/permission denied/i);

    comoVitrine();
    await expect(comOrgao(A, (tx) => tx.paginaVersao.findMany())).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.pagina.findFirst({ select: { rascunhoPor: true } }))).rejects.toThrow(/permission denied/i);
  });
});
