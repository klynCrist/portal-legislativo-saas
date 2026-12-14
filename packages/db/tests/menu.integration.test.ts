/**
 * Fase 8b: menu do portal. O painel grava o menu do órgão (com páginas próprias pelo id,
 * links externos e grupos) e pode voltar ao padrão; o histórico guarda antes e depois. A
 * vitrine lê o menu e só acha as páginas próprias no ar do próprio órgão.
 */
import type { DadosDaPagina } from '@portal/blocos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  comOrgao,
  criarPaginaPropria,
  implantarOrgao,
  menuNoPainel,
  obterPrisma,
  obterPrismaPlataforma,
  paginasPropriasNoAr,
  publicarPagina,
  salvarMenuDoOrgao,
  voltarAoMenuPadrao,
} from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-menu-a';
const B = 'orgao-menu-b';
const ADMIN: AutorDaAlteracao = { usuarioId: 'u-admin', nome: 'Administradora', email: 'admin@menu.test', ip: null };

const comoVitrine = () => {
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
};
const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

const paginaComTexto = (titulo: string): DadosDaPagina => ({
  root: { props: { titulo } },
  content: [{ type: 'Texto', props: { id: 't', titulo: '', texto: '<p>Conteúdo da página.</p>' } }],
});

/** Id de uma página própria criada (e publicada, se pedido) no órgão. */
async function paginaPropria(orgaoId: string, endereco: string, publicar: boolean): Promise<string> {
  comoPainel();
  expect(await criarPaginaPropria(orgaoId, ADMIN, { titulo: endereco, endereco })).toMatchObject({ ok: true });
  if (publicar) expect((await publicarPagina(orgaoId, endereco, ADMIN, paginaComTexto(`Título de ${endereco}`), null)).ok).toBe(true);
  const pagina = await comOrgao(orgaoId, (tx) => tx.pagina.findUnique({ where: { orgaoId_slug: { orgaoId, slug: endereco } } }));
  if (!pagina) throw new Error('página não criada');
  return pagina.id;
}

let historia = '';
let rascunho = '';
let deOutroOrgao = '';

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '01'],
    [B, '02'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.009/0001-${n}`, uf: 'MT', municipio: id });
  }
  historia = await paginaPropria(A, 'historia', true);
  rascunho = await paginaPropria(A, 'em-construcao', false);
  deOutroOrgao = await paginaPropria(B, 'de-b', true);
});

afterAll(async () => {
  comoPainel();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

const menuDeA = () => ({
  itens: [
    { id: 'inicio', tipo: 'pagina', href: '/' },
    {
      id: 'sobre',
      tipo: 'grupo',
      rotulo: '  Sobre a Câmara ',
      itens: [
        { id: 'historia', tipo: 'propria', paginaId: historia },
        { id: 'em-construcao', tipo: 'propria', paginaId: rascunho, rotulo: 'Em construção' },
      ],
    },
    { id: 'prefeitura', tipo: 'externo', url: 'https://www.exemplo.gov.br', rotulo: 'Prefeitura' },
  ],
});

describe('menu do portal', () => {
  it('sem menu gravado, vale o padrão do template', async () => {
    comoPainel();
    expect(await menuNoPainel(A)).toEqual({ menu: null, template: 'camara', templateVersao: 1 });
  });

  it('grava o menu, com o texto limpo, e registra antes e depois; sem mudança, nada', async () => {
    comoPainel();
    expect(await salvarMenuDoOrgao(A, ADMIN, menuDeA())).toEqual({ ok: true });
    const salvo = await menuNoPainel(A);
    expect(salvo?.menu?.itens[1]).toMatchObject({ tipo: 'grupo', rotulo: 'Sobre a Câmara' });

    const registros = () => comOrgao(A, (tx) => tx.auditoria.findMany({ where: { acao: 'menu.alterado' } }));
    expect((await registros()).map((registro) => registro.resumo)).toEqual(['Alterou o menu do portal (3 itens no topo, 1 grupo)']);
    expect(await salvarMenuDoOrgao(A, ADMIN, menuDeA())).toEqual({ ok: true });
    expect(await registros()).toHaveLength(1);
  });

  it('recusa página de outro órgão e menu com problema, sem gravar', async () => {
    comoPainel();
    const comPaginaDeB = { itens: [{ id: 'b', tipo: 'propria', paginaId: deOutroOrgao }] };
    expect(await salvarMenuDoOrgao(A, ADMIN, comPaginaDeB)).toEqual({ ok: false, problemas: ['Item 1: a página foi excluída. Remova o item do menu.'] });
    expect(await salvarMenuDoOrgao(A, ADMIN, { itens: [] })).toMatchObject({ ok: false });
    expect((await menuNoPainel(A))?.menu?.itens).toHaveLength(3);
  });

  it('a vitrine lê o menu e só acha as páginas no ar do próprio órgão; não grava', async () => {
    comoVitrine();
    const config = await comOrgao(A, (tx) => tx.orgaoConfig.findUnique({ where: { orgaoId: A }, select: { menu: true } }));
    expect(config?.menu).toMatchObject({ itens: expect.any(Array) });
    expect(await paginasPropriasNoAr(A, [historia, rascunho, deOutroOrgao])).toEqual([{ id: historia, slug: 'historia', titulo: 'Título de historia' }]);
    await expect(comOrgao(A, (tx) => tx.orgaoConfig.update({ where: { orgaoId: A }, data: { menu: { itens: [] } } }))).rejects.toThrow(
      /permission denied/i,
    );
  });

  it('volta ao padrão, com o menu de antes no histórico', async () => {
    comoPainel();
    expect(await voltarAoMenuPadrao(A, ADMIN)).toBe(true);
    expect((await menuNoPainel(A))?.menu).toBeNull();
    const registro = await comOrgao(A, (tx) => tx.auditoria.findFirst({ where: { acao: 'menu.padrao' } }));
    expect(registro?.antes).toMatchObject({ menu: { itens: expect.any(Array) } });
    expect(await voltarAoMenuPadrao(A, ADMIN)).toBe(false);
  });
});
