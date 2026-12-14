/**
 * Fase 6a: páginas por blocos. A implantação copia a página inicial do template para
 * o órgão; a vitrine lê só o publicado; o painel grava rascunho e publicação, só no
 * próprio órgão, e não apaga.
 */
import { PAGINA_INICIAL_CAMARA_V1 } from '@portal/blocos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comOrgao, implantarOrgao, obterPrisma, obterPrismaPlataforma, PAGINA_INICIAL, paginaPublicada } from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-paginas-a';
const B = 'orgao-paginas-b';

const comoVitrine = () => {
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
};
const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '74'],
    [B, '99'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
});

afterAll(async () => {
  comoPainel();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('páginas por blocos', () => {
  it('a implantação copia a página inicial do template para o órgão', async () => {
    comoVitrine();
    expect(await paginaPublicada(A, PAGINA_INICIAL)).toMatchObject({
      titulo: 'Página inicial',
      template: 'camara',
      templateVersao: 1,
      publicado: PAGINA_INICIAL_CAMARA_V1,
    });
  });

  it('o painel grava rascunho e publicação no próprio órgão, e o rascunho não chega à vitrine', async () => {
    comoPainel();
    const rascunho = { root: { props: {} }, content: [{ type: 'Texto', props: { id: 't', texto: 'Rascunho em edição.' } }] };
    await comOrgao(A, (tx) =>
      tx.pagina.update({ where: { orgaoId_slug: { orgaoId: A, slug: PAGINA_INICIAL } }, data: { rascunho, rascunhoEm: new Date() } }),
    );
    // A página de outro órgão não aparece para o painel de A.
    expect(await comOrgao(A, (tx) => tx.pagina.findMany({ where: { orgaoId: B } }))).toEqual([]);
    // O painel exclui páginas próprias (Fase 8a), mas a inicial nunca: a política do banco a deixa de fora.
    expect(await comOrgao(A, (tx) => tx.pagina.deleteMany())).toEqual({ count: 0 });
    expect(await comOrgao(A, (tx) => tx.pagina.count({ where: { slug: PAGINA_INICIAL } }))).toBe(1);
    await expect(
      comOrgao(A, (tx) => tx.pagina.updateMany({ data: { template: 'outro' } })),
    ).rejects.toThrow(/permission denied/i);

    comoVitrine();
    expect((await paginaPublicada(A, PAGINA_INICIAL))?.publicado).toEqual(PAGINA_INICIAL_CAMARA_V1);
    await expect(comOrgao(A, (tx) => tx.pagina.update({ where: { orgaoId_slug: { orgaoId: A, slug: PAGINA_INICIAL } }, data: { titulo: 'x' } }))).rejects.toThrow(
      /permission denied/i,
    );
  });
});
