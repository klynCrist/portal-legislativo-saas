import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  atualizarNoticia,
  comOrgao,
  criarNoticia,
  type DadosDaNoticia,
  excluirCategoria,
  excluirNoticia,
  implantarOrgao,
  listarCategoriasDoPainel,
  listarHistorico,
  listarNoticiasDoPainel,
  listarNoticiasPublicadas,
  obterNoticiaDoPainel,
  obterPrisma,
  obterPrismaPlataforma,
  salvarCategoria,
  situacaoDaNoticia,
} from '../src';

const P = 'orgao-painel-p';
const Q = 'orgao-painel-q';
const DIA = 24 * 60 * 60 * 1000;
const AUTOR: AutorDaAlteracao = { usuarioId: 'usuario-teste', nome: 'Pessoa Editora', email: 'editora@p.test', ip: '203.0.113.7' };

let categoriaDeP = '';
let categoriaDeQ = '';

function noticia(dados: Partial<DadosDaNoticia> = {}): DadosDaNoticia {
  return {
    titulo: 'Sessão aprova o orçamento',
    slug: 'sessao-aprova-o-orcamento',
    resumo: null,
    conteudo: 'Primeiro parágrafo.\n\nSegundo parágrafo.',
    autor: 'Assessoria de Comunicação',
    categoriaId: null,
    status: 'RASCUNHO',
    publicadaEm: null,
    imagemArquivoId: null,
    imagemDescricao: null,
    creditoImagem: null,
    ...dados,
  };
}

async function ultimaAcao(orgaoId: string) {
  const { itens } = await listarHistorico(orgaoId, 1, 1);
  return itens[0];
}

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [P, '61'],
    [Q, '62'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  const resultadoP = await salvarCategoria(P, AUTOR, { nome: 'Sessões', slug: 'sessoes' });
  const resultadoQ = await salvarCategoria(Q, AUTOR, { nome: 'Sessões', slug: 'sessoes' });
  if (!resultadoP.ok || !resultadoQ.ok) throw new Error('categorias de teste não foram criadas');
  categoriaDeP = resultadoP.id;
  categoriaDeQ = resultadoQ.id;
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('notícias no painel', () => {
  it('cria em rascunho, registra quem criou e não mostra na vitrine', async () => {
    const criada = await criarNoticia(P, AUTOR, noticia({ categoriaId: categoriaDeP }));
    expect(criada.ok).toBe(true);
    expect(await ultimaAcao(P)).toMatchObject({
      acao: 'noticia.criada',
      resumo: 'Criou a notícia “Sessão aprova o orçamento”',
      usuarioNome: 'Pessoa Editora',
    });
    expect((await listarNoticiasPublicadas(P)).total).toBe(0);
  });

  it('não aceita endereço repetido nem categoria de outro órgão', async () => {
    expect(await criarNoticia(P, AUTOR, noticia())).toEqual({ ok: false, erro: 'slug-em-uso' });
    expect(await criarNoticia(P, AUTOR, noticia({ slug: 'outra', categoriaId: categoriaDeQ }))).toEqual({
      ok: false,
      erro: 'categoria-inexistente',
    });
    // O mesmo endereço em outro órgão pode.
    expect((await criarNoticia(Q, AUTOR, noticia())).ok).toBe(true);
  });

  it('publicar leva à vitrine e a auditoria guarda só o que mudou', async () => {
    const [atual] = (await listarNoticiasDoPainel(P, { busca: 'orçamento' })).itens;
    if (!atual) throw new Error('notícia de teste sumiu');
    const publicadaEm = new Date(Date.now() - 60_000);
    const resultado = await atualizarNoticia(P, AUTOR, atual.id, noticia({ categoriaId: categoriaDeP, status: 'PUBLICADA', publicadaEm }));
    expect(resultado.ok).toBe(true);

    const registro = await comOrgao(P, (tx) => tx.auditoria.findFirst({ where: { acao: 'noticia.publicada' } }));
    expect(registro?.antes).toEqual({ status: 'RASCUNHO', publicadaEm: null });
    expect(registro?.depois).toEqual({ status: 'PUBLICADA', publicadaEm: publicadaEm.toISOString() });
    expect(registro?.ip).toBe('203.0.113.7');
    expect((await listarNoticiasPublicadas(P)).itens.map((n) => n.slug)).toEqual(['sessao-aprova-o-orcamento']);

    // Salvar sem mudar nada não gera registro novo.
    const antes = (await listarHistorico(P)).total;
    await atualizarNoticia(P, AUTOR, atual.id, noticia({ categoriaId: categoriaDeP, status: 'PUBLICADA', publicadaEm }));
    expect((await listarHistorico(P)).total).toBe(antes);
  });

  it('agendar tira da vitrine até a data; despublicar e arquivar ficam registrados', async () => {
    const criada = await criarNoticia(P, AUTOR, noticia({ titulo: 'Notícia agendada', slug: 'agendada', status: 'PUBLICADA', publicadaEm: new Date(Date.now() + DIA) }));
    if (!criada.ok) throw new Error('não criou');
    expect((await ultimaAcao(P))?.acao).toBe('noticia.agendada');
    const agendada = await obterNoticiaDoPainel(P, criada.id);
    expect(agendada && situacaoDaNoticia(agendada)).toBe('agendada');
    expect((await listarNoticiasPublicadas(P)).itens.map((n) => n.slug)).not.toContain('agendada');

    const [publicada] = (await listarNoticiasDoPainel(P, { situacao: 'publicada' })).itens;
    if (!publicada) throw new Error('sem publicada');
    await atualizarNoticia(P, AUTOR, publicada.id, noticia({ categoriaId: categoriaDeP, status: 'RASCUNHO', publicadaEm: publicada.publicadaEm }));
    expect((await ultimaAcao(P))?.acao).toBe('noticia.despublicada');
    await atualizarNoticia(P, AUTOR, publicada.id, noticia({ categoriaId: categoriaDeP, status: 'ARQUIVADA', publicadaEm: publicada.publicadaEm }));
    expect((await ultimaAcao(P))?.acao).toBe('noticia.arquivada');
    expect((await listarNoticiasPublicadas(P)).total).toBe(0);
  });

  it('filtra a lista do painel por situação, categoria e título', async () => {
    const titulos = async (filtros: Parameters<typeof listarNoticiasDoPainel>[1]) =>
      (await listarNoticiasDoPainel(P, filtros)).itens.map((n) => n.titulo);
    expect(await titulos({ situacao: 'agendada' })).toEqual(['Notícia agendada']);
    expect(await titulos({ situacao: 'arquivada' })).toEqual(['Sessão aprova o orçamento']);
    expect(await titulos({ categoriaId: categoriaDeP })).toEqual(['Sessão aprova o orçamento']);
    expect(await titulos({ busca: 'AGENDADA' })).toEqual(['Notícia agendada']);
  });

  it('outro órgão não altera nem exclui as notícias deste', async () => {
    const [deP] = (await listarNoticiasDoPainel(P, {})).itens;
    if (!deP) throw new Error('sem notícia');
    expect(await atualizarNoticia(Q, AUTOR, deP.id, noticia({ slug: 'invasao' }))).toEqual({ ok: false, erro: 'nao-encontrada' });
    expect(await excluirNoticia(Q, AUTOR, deP.id)).toEqual({ ok: false, erro: 'nao-encontrada' });
    expect(await obterNoticiaDoPainel(Q, deP.id)).toBeNull();
  });

  it('excluir guarda a notícia inteira na auditoria', async () => {
    const [agendada] = (await listarNoticiasDoPainel(P, { situacao: 'agendada' })).itens;
    if (!agendada) throw new Error('sem agendada');
    expect((await excluirNoticia(P, AUTOR, agendada.id)).ok).toBe(true);
    expect(await obterNoticiaDoPainel(P, agendada.id)).toBeNull();
    const registro = await comOrgao(P, (tx) => tx.auditoria.findFirst({ where: { acao: 'noticia.excluida' } }));
    expect(registro?.antes).toMatchObject({ titulo: 'Notícia agendada', slug: 'agendada', conteudo: expect.any(String) });
  });
});

describe('categorias', () => {
  it('renomeia, não repete endereço e, ao excluir, as notícias ficam sem categoria', async () => {
    expect((await salvarCategoria(P, AUTOR, { id: categoriaDeP, nome: 'Sessões plenárias', slug: 'sessoes-plenarias' })).ok).toBe(true);
    expect((await ultimaAcao(P))?.resumo).toBe('Renomeou a categoria “Sessões” para “Sessões plenárias”');

    const outra = await salvarCategoria(P, AUTOR, { nome: 'Institucional', slug: 'institucional' });
    expect(outra.ok).toBe(true);
    expect(await salvarCategoria(P, AUTOR, { nome: 'Institucional', slug: 'institucional' })).toEqual({ ok: false, erro: 'slug-em-uso' });

    expect((await excluirCategoria(P, AUTOR, categoriaDeP)).ok).toBe(true);
    expect((await listarCategoriasDoPainel(P)).map((c) => c.nome)).toEqual(['Institucional']);
    const [arquivada] = (await listarNoticiasDoPainel(P, { situacao: 'arquivada' })).itens;
    expect(arquivada?.categoria).toBeNull();
  });
});

describe('auditoria', () => {
  it('ninguém altera nem apaga o histórico, nem o painel nem o Super Admin', async () => {
    await expect(comOrgao(P, (tx) => tx.auditoria.updateMany({ data: { resumo: 'apagado' } }))).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(P, (tx) => tx.auditoria.deleteMany())).rejects.toThrow(/permission denied/i);
    await expect(obterPrismaPlataforma().auditoria.deleteMany()).rejects.toThrow(/permission denied/i);
  });

  it('cada órgão vê só o próprio histórico, do mais recente para o mais antigo', async () => {
    const deP = await listarHistorico(P);
    expect(deP.itens[0]?.acao).toBe('categoria_noticia.excluida');
    const deQ = await listarHistorico(Q);
    expect(deQ.itens.map((r) => r.acao)).toEqual(['noticia.criada', 'categoria_noticia.criada']);
  });
});

describe('texto rico das notícias', () => {
  it('grava o HTML limpo, venha de onde vier', async () => {
    const criada = await criarNoticia(
      P,
      AUTOR,
      noticia({ slug: 'texto-rico-sujo', conteudo: '<p onclick="roubar()">Oi <script>alert(1)</script><strong>mundo</strong></p><iframe src="https://golpe.test"></iframe>' }),
    );
    if (!criada.ok) throw new Error('não criou');
    expect((await obterNoticiaDoPainel(P, criada.id))?.conteudo).toBe('<p>Oi <strong>mundo</strong></p>');
  });

  it('a notícia de antes do editor, aberta e salva sem mudança, não suja o histórico', async () => {
    // Gravada como era antes da 6e: parágrafos separados por linha em branco.
    const antiga = await comOrgao(P, (tx) =>
      tx.noticia.create({ data: { orgaoId: P, ...noticia({ slug: 'antes-do-editor' }) }, select: { id: true } }),
    );
    const total = (await listarHistorico(P, 1, 1)).total;
    // O editor abre o texto em parágrafos e manda o HTML de volta.
    const doEditor = noticia({ slug: 'antes-do-editor', conteudo: '<p>Primeiro parágrafo.</p><p>Segundo parágrafo.</p>' });
    expect(await atualizarNoticia(P, AUTOR, antiga.id, doEditor)).toEqual({ ok: true, id: antiga.id });
    expect((await listarHistorico(P, 1, 1)).total).toBe(total);

    // Mudou o título: o histórico registra só o título, não a troca de formato do texto.
    await atualizarNoticia(P, AUTOR, antiga.id, { ...doEditor, titulo: 'Título novo da notícia' });
    const registro = await comOrgao(P, (tx) =>
      tx.auditoria.findFirst({ where: { entidadeId: antiga.id }, orderBy: { criadoEm: 'desc' }, select: { depois: true } }),
    );
    expect(Object.keys((registro?.depois as Record<string, unknown> | null) ?? {})).toEqual(['titulo']);
  });
});
