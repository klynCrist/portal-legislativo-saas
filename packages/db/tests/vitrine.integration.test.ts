/**
 * A vitrine roda com o papel `portal_vitrine`: lê tudo o que mostra e não grava
 * nada, nem enxerga as contas do painel. Se alguém comprometer a vitrine, não
 * consegue alterar o portal de nenhum órgão.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  anosDaSecaoDaTransparencia,
  buscar,
  buscarPaginasProprias,
  comOrgao,
  encontrarOrgaoIdPorHost,
  implantarOrgao,
  listarComissoes,
  listarDocumentos,
  listarEventosEntre,
  listarItensDaTransparencia,
  listarNoticiasPublicadas,
  listarProximosEventos,
  listarVereadores,
  obterArquivo,
  obterDocumento,
  obterFiltrosDeDocumentos,
  obterMesaDiretora,
  obterNoticiaPublicada,
  obterPrisma,
  obterPrismaPlataforma,
  obterVereador,
  PAGINA_INICIAL,
  paginaPublicada,
  paginasPropriasNoAr,
  paginasPropriasPublicadas,
  secoesPublicadasDaTransparencia,
  termosDeBusca,
} from '../src';
import { URLS_TESTE } from './ambiente';

const V = 'orgao-vitrine-v';
const DIA = 24 * 60 * 60 * 1000;
const urlDoApp = process.env.DATABASE_URL;

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  await implantarOrgao(p, { id: V, nome: 'Câmara V', slug: 'camara-v', cnpj: '00.000.000/0000-71', uf: 'MT', municipio: 'V' });
  await p.noticia.create({
    data: { orgaoId: V, titulo: 'Orçamento aprovado', slug: 'orcamento', conteudo: '.', status: 'PUBLICADA', publicadaEm: new Date(Date.now() - DIA) },
  });
  const vereador = await p.vereador.create({ data: { orgaoId: V, nome: 'Ana', slug: 'ana' } });
  await p.membroMesaDiretora.create({ data: { orgaoId: V, vereadorId: vereador.id, cargo: 'Presidente' } });
  const comissao = await p.comissao.create({ data: { orgaoId: V, nome: 'Finanças', slug: 'financas' } });
  await p.membroComissao.create({ data: { orgaoId: V, comissaoId: comissao.id, vereadorId: vereador.id } });
  await p.evento.create({ data: { orgaoId: V, titulo: 'Sessão', inicio: new Date(Date.now() + DIA), publicado: true } });
  const tipo = await p.tipoDocumento.create({ data: { orgaoId: V, nome: 'Lei', slug: 'lei' } });
  await p.documentoLegislativo.create({
    data: { orgaoId: V, tipoId: tipo.id, numero: 1, ano: 2026, ementa: 'Orçamento.', data: new Date('2026-01-02'), publicado: true },
  });
  await p.itemTransparencia.create({ data: { orgaoId: V, categoria: 'PESSOAL', titulo: 'Folha', url: 'https://folha.test', publicado: true } });
  await p.arquivo.create({
    data: { orgaoId: V, chave: 'chave-da-vitrine', caminho: 'v/2026/11/a.jpg', nome: 'a.jpg', nomeOriginal: 'a.jpg', tipo: 'image/jpeg', bytes: 10 },
  });

  // Daqui em diante, o cliente da aplicação conecta como a vitrine.
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  process.env.DATABASE_URL = urlDoApp;
  await obterPrismaPlataforma().$disconnect();
});

describe('papel da vitrine', () => {
  it('conecta como portal_vitrine', async () => {
    const linhas = await obterPrisma().$queryRaw<{ papel: string }[]>`SELECT current_user AS papel`;
    expect(linhas[0]?.papel).toBe('portal_vitrine');
  });

  it('lê tudo o que a vitrine mostra', async () => {
    expect(await encontrarOrgaoIdPorHost('camara-v.portais.test', 'portais.test')).toBe(V);
    expect((await comOrgao(V, (tx) => tx.orgaoConfig.findUnique({ where: { orgaoId: V } })))?.nomeOficial).toBe('Câmara V');
    expect((await listarNoticiasPublicadas(V)).total).toBe(1);
    expect(await obterNoticiaPublicada(V, 'orcamento')).not.toBeNull();
    expect(await listarVereadores(V)).toHaveLength(1);
    expect(await obterVereador(V, 'ana')).not.toBeNull();
    expect(await obterMesaDiretora(V)).toHaveLength(1);
    expect(await listarComissoes(V)).toHaveLength(1);
    expect(await listarEventosEntre(V, new Date(Date.now() - DIA), new Date(Date.now() + 2 * DIA))).toHaveLength(1);
    expect(await listarProximosEventos(V, new Date())).toHaveLength(1);
    expect((await listarDocumentos(V, {})).total).toBe(1);
    expect((await obterFiltrosDeDocumentos(V)).anos).toEqual([2026]);
    expect(await obterDocumento(V, 'lei', 2026, 1)).not.toBeNull();
    expect(await secoesPublicadasDaTransparencia(V)).toEqual([{ categoria: 'PESSOAL', total: 1, ultimaPublicacao: null }]);
    expect((await listarItensDaTransparencia(V, 'PESSOAL')).itens.map((item) => item.titulo)).toEqual(['Folha']);
    expect(await anosDaSecaoDaTransparencia(V, 'PESSOAL')).toEqual([]);
    expect((await obterArquivo(V, 'chave-da-vitrine'))?.tipo).toBe('image/jpeg');
    // A página inicial copiada na implantação; o rascunho não faz parte do que a vitrine lê.
    expect(await paginaPublicada(V, PAGINA_INICIAL)).toMatchObject({ template: 'camara', templateVersao: 1 });
    await expect(comOrgao(V, (tx) => tx.pagina.findFirst({ select: { rascunho: true } }))).rejects.toThrow(/permission denied/i);
    // Páginas próprias (Fase 8a): o mapa do site e a busca leem `publicada` e `texto_busca`.
    expect(await paginasPropriasPublicadas(V)).toEqual([]);
    expect(await buscarPaginasProprias(V, termosDeBusca('historia'))).toEqual([]);
    // Menu do portal (Fase 8b): a coluna do menu e as páginas próprias que ele usa.
    expect(await comOrgao(V, (tx) => tx.orgaoConfig.findUnique({ where: { orgaoId: V }, select: { menu: true } }))).toEqual({ menu: null });
    expect(await paginasPropriasNoAr(V, ['pagina-que-nao-existe'])).toEqual([]);

    const resultados = await buscar(V, termosDeBusca('orcamento'));
    expect(resultados.noticias?.total).toBe(1);
    expect(resultados.documentos?.total).toBe(1);
  });

  it('não grava nada', async () => {
    await expect(
      comOrgao(V, (tx) => tx.noticia.create({ data: { orgaoId: V, titulo: 'x', slug: 'x', conteudo: '.' } })),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      comOrgao(V, (tx) => tx.orgaoConfig.update({ where: { orgaoId: V }, data: { telefone: '0' } })),
    ).rejects.toThrow(/permission denied/i);
    await expect(obterPrisma().organization.updateMany({ data: { name: 'x' } })).rejects.toThrow(/permission denied/i);
    // As tabelas que o painel passou a gravar na Fase 4c continuam só de leitura para a vitrine.
    await expect(
      comOrgao(V, (tx) => tx.evento.create({ data: { orgaoId: V, titulo: 'x', inicio: new Date() } })),
    ).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(V, (tx) => tx.itemTransparencia.deleteMany())).rejects.toThrow(/permission denied/i);
    // Idem para as da Fase 4d (vereadores, Mesa e comissões).
    await expect(
      comOrgao(V, (tx) => tx.vereador.create({ data: { orgaoId: V, nome: 'x', slug: 'x' } })),
    ).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(V, (tx) => tx.membroComissao.deleteMany())).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(V, (tx) => tx.membroMesaDiretora.deleteMany())).rejects.toThrow(/permission denied/i);
    // As páginas, que o painel cria, publica, tira do ar e exclui (Fase 8a).
    await expect(comOrgao(V, (tx) => tx.pagina.updateMany({ data: { publicada: false } }))).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(V, (tx) => tx.pagina.deleteMany())).rejects.toThrow(/permission denied/i);
    await expect(
      comOrgao(V, (tx) =>
        tx.arquivo.create({ data: { orgaoId: V, chave: 'x', caminho: 'x', nome: 'x', nomeOriginal: 'x', tipo: 'image/png', bytes: 1 } }),
      ),
    ).rejects.toThrow(/permission denied/i);
  });

  it('não enxerga contas, sessões nem a auditoria', async () => {
    await expect(obterPrisma().user.findFirst()).rejects.toThrow(/permission denied/i);
    await expect(obterPrisma().session.findFirst()).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(V, (tx) => tx.auditoria.findFirst())).rejects.toThrow(/permission denied/i);
  });
});
