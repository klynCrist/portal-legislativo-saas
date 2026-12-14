/**
 * Notícias e categorias no Painel do Órgão. Toda gravação roda em `comOrgao` (o RLS
 * só deixa mexer no próprio órgão), confere as referências (a categoria tem de ser
 * do mesmo órgão) e registra a auditoria na mesma transação.
 */
import { arquivoDoOrgao, RESUMO_DA_IMAGEM } from './arquivos';
import { type AutorDaAlteracao, diferencas, paraJson, registrarAuditoria, textoRicoLimpo } from './auditoria';
import type { Prisma, StatusNoticia } from './generated/prisma/client';
import { type Resultado, violouUnicidade } from './gravacao';
import { comOrgao, type TransacaoDoOrgao } from './orgao';

export interface DadosDaNoticia {
  titulo: string;
  slug: string;
  resumo: string | null;
  /** Parágrafos separados por linha em branco. */
  conteudo: string;
  /** Quem assina a matéria (ex.: "Assessoria de Comunicação"). */
  autor: string | null;
  categoriaId: string | null;
  status: StatusNoticia;
  /** No futuro, com status PUBLICADA, a notícia fica agendada. */
  publicadaEm: Date | null;
  /** Imagem enviada pelo painel (do mesmo órgão). */
  imagemArquivoId: string | null;
  /** Obrigatória com imagem: o que ela mostra, para quem não enxerga (eMAG). */
  imagemDescricao: string | null;
  creditoImagem: string | null;
}

export type ErroDeGravacao =
  | 'slug-em-uso'
  | 'categoria-inexistente'
  | 'imagem-inexistente'
  | 'descricao-da-imagem'
  | 'nao-encontrada';
export type ResultadoDaGravacao = Resultado<ErroDeGravacao>;

const CAMPOS_DA_NOTICIA = {
  titulo: true,
  slug: true,
  resumo: true,
  conteudo: true,
  autor: true,
  categoriaId: true,
  status: true,
  publicadaEm: true,
  imagemArquivoId: true,
  imagemDescricao: true,
  creditoImagem: true,
} as const;

/** Categoria e imagem precisam ser do mesmo órgão (o RLS esconde as dos outros); imagem exige descrição. */
async function conferirReferencias(tx: TransacaoDoOrgao, dados: DadosDaNoticia): Promise<ErroDeGravacao | null> {
  if (dados.categoriaId && !(await tx.categoriaNoticia.findFirst({ where: { id: dados.categoriaId }, select: { id: true } }))) {
    return 'categoria-inexistente';
  }
  if (dados.imagemArquivoId) {
    if (!(await arquivoDoOrgao(tx, dados.imagemArquivoId, 'imagem'))) return 'imagem-inexistente';
    if (!dados.imagemDescricao?.trim()) return 'descricao-da-imagem';
  }
  return null;
}

/** O que aconteceu com a notícia, para a auditoria. */
function acaoDaMudanca(antes: StatusNoticia | null, depois: DadosDaNoticia): { acao: string; verbo: string } {
  const agendada = depois.status === 'PUBLICADA' && depois.publicadaEm !== null && depois.publicadaEm > new Date();
  if (depois.status === 'PUBLICADA' && antes !== 'PUBLICADA') {
    return agendada ? { acao: 'noticia.agendada', verbo: 'Agendou a publicação da' } : { acao: 'noticia.publicada', verbo: 'Publicou a' };
  }
  if (antes === 'PUBLICADA' && depois.status === 'RASCUNHO') return { acao: 'noticia.despublicada', verbo: 'Tirou do ar a' };
  if (depois.status === 'ARQUIVADA' && antes !== 'ARQUIVADA') return { acao: 'noticia.arquivada', verbo: 'Arquivou a' };
  return { acao: 'noticia.alterada', verbo: 'Alterou a' };
}

/** A notícia com o texto rico limpo (o painel já manda limpo; o banco garante). */
function noticiaLimpa(dados: DadosDaNoticia): DadosDaNoticia {
  return { ...dados, conteudo: textoRicoLimpo(dados.conteudo) ?? '' };
}

export async function criarNoticia(orgaoId: string, autor: AutorDaAlteracao, entrada: DadosDaNoticia): Promise<ResultadoDaGravacao> {
  const dados = noticiaLimpa(entrada);
  try {
    return await comOrgao(orgaoId, async (tx): Promise<ResultadoDaGravacao> => {
      const erroDeReferencia = await conferirReferencias(tx, dados);
      if (erroDeReferencia) return { ok: false, erro: erroDeReferencia };
      if (await tx.noticia.findFirst({ where: { slug: dados.slug }, select: { id: true } })) return { ok: false, erro: 'slug-em-uso' };

      const { id } = await tx.noticia.create({ data: { orgaoId, ...dados }, select: { id: true } });
      // Criada já publicada (ou agendada): um registro só, com a ação de publicar.
      const { acao, verbo } =
        dados.status === 'PUBLICADA' ? acaoDaMudanca(null, dados) : { acao: 'noticia.criada', verbo: 'Criou a' };
      await registrarAuditoria(tx, orgaoId, autor, {
        acao,
        entidade: 'noticia',
        entidadeId: id,
        resumo: `${verbo} notícia “${dados.titulo}”`,
        depois: paraJson(dados),
      });
      return { ok: true, id };
    });
  } catch (erro) {
    // Duas pessoas salvando o mesmo endereço ao mesmo tempo: a verificação acima não pega, o índice único pega.
    if (violouUnicidade(erro)) return { ok: false, erro: 'slug-em-uso' };
    throw erro;
  }
}

export async function atualizarNoticia(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  entrada: DadosDaNoticia,
): Promise<ResultadoDaGravacao> {
  const dados = noticiaLimpa(entrada);
  try {
    return await comOrgao(orgaoId, async (tx): Promise<ResultadoDaGravacao> => {
      const atual = await tx.noticia.findFirst({ where: { id }, select: CAMPOS_DA_NOTICIA });
      if (!atual) return { ok: false, erro: 'nao-encontrada' };
      const erroDeReferencia = await conferirReferencias(tx, dados);
      if (erroDeReferencia) return { ok: false, erro: erroDeReferencia };
      if (await tx.noticia.findFirst({ where: { slug: dados.slug, NOT: { id } }, select: { id: true } })) {
        return { ok: false, erro: 'slug-em-uso' };
      }

      const mudancas = diferencas({ ...atual, conteudo: textoRicoLimpo(atual.conteudo) ?? '' }, { ...dados });
      if (!mudancas) return { ok: true, id };

      await tx.noticia.update({ where: { id }, data: dados });
      const { acao, verbo } = acaoDaMudanca(atual.status, dados);
      await registrarAuditoria(tx, orgaoId, autor, {
        acao,
        entidade: 'noticia',
        entidadeId: id,
        resumo: `${verbo} notícia “${dados.titulo}”`,
        ...mudancas,
      });
      return { ok: true, id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'slug-em-uso' };
    throw erro;
  }
}

export async function excluirNoticia(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<ResultadoDaGravacao> {
  return comOrgao(orgaoId, async (tx): Promise<ResultadoDaGravacao> => {
    // O texto de busca é refeito pelo banco a partir do resto: não precisa ir para o histórico.
    const atual = await tx.noticia.findFirst({ where: { id }, omit: { textoNormalizado: true } });
    if (!atual) return { ok: false, erro: 'nao-encontrada' };
    await tx.noticia.delete({ where: { id } });
    // O registro inteiro fica na auditoria: dá para recuperar a notícia se foi engano.
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'noticia.excluida',
      entidade: 'noticia',
      entidadeId: id,
      resumo: `Excluiu a notícia “${atual.titulo}”`,
      antes: paraJson(atual),
    });
    return { ok: true, id };
  });
}

export const NOTICIAS_DO_PAINEL_POR_PAGINA = 20;

export type SituacaoDaNoticia = 'rascunho' | 'publicada' | 'agendada' | 'arquivada';

export interface FiltrosDoPainel {
  situacao?: SituacaoDaNoticia | null;
  categoriaId?: string | null;
  /** Trecho do título. */
  busca?: string | null;
}

function ondeEstaNaSituacao(situacao: SituacaoDaNoticia, agora: Date): Prisma.NoticiaWhereInput {
  switch (situacao) {
    case 'rascunho':
      return { status: 'RASCUNHO' };
    case 'publicada':
      return { status: 'PUBLICADA', publicadaEm: { lte: agora } };
    case 'agendada':
      return { status: 'PUBLICADA', publicadaEm: { gt: agora } };
    case 'arquivada':
      return { status: 'ARQUIVADA' };
  }
}

/** Situação para mostrar na lista: a agendada é uma publicada com data no futuro. */
export function situacaoDaNoticia(noticia: { status: StatusNoticia; publicadaEm: Date | null }, agora = new Date()): SituacaoDaNoticia {
  if (noticia.status === 'RASCUNHO') return 'rascunho';
  if (noticia.status === 'ARQUIVADA') return 'arquivada';
  return noticia.publicadaEm && noticia.publicadaEm > agora ? 'agendada' : 'publicada';
}

/** Todas as notícias do órgão (inclusive rascunhos), das alteradas por último às mais antigas. */
export async function listarNoticiasDoPainel(
  orgaoId: string,
  filtros: FiltrosDoPainel,
  pagina = 1,
  porPagina = NOTICIAS_DO_PAINEL_POR_PAGINA,
) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  const agora = new Date();
  const where: Prisma.NoticiaWhereInput = {
    ...(filtros.situacao ? ondeEstaNaSituacao(filtros.situacao, agora) : {}),
    ...(filtros.categoriaId ? { categoriaId: filtros.categoriaId } : {}),
    ...(filtros.busca ? { titulo: { contains: filtros.busca, mode: 'insensitive' as const } } : {}),
  };
  return comOrgao(orgaoId, async (tx) => {
    const total = await tx.noticia.count({ where });
    const itens = await tx.noticia.findMany({
      where,
      orderBy: [{ atualizadaEm: 'desc' }, { id: 'asc' }],
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: {
        id: true,
        titulo: true,
        slug: true,
        status: true,
        publicadaEm: true,
        atualizadaEm: true,
        categoria: { select: { nome: true } },
      },
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}

/** Quantas notícias há em cada situação, para a página inicial do painel. */
export async function resumoDasNoticias(orgaoId: string): Promise<Record<SituacaoDaNoticia, number>> {
  const agora = new Date();
  return comOrgao(orgaoId, async (tx) => {
    const contar = (situacao: SituacaoDaNoticia) => tx.noticia.count({ where: ondeEstaNaSituacao(situacao, agora) });
    return {
      rascunho: await contar('rascunho'),
      publicada: await contar('publicada'),
      agendada: await contar('agendada'),
      arquivada: await contar('arquivada'),
    };
  });
}

export async function obterNoticiaDoPainel(orgaoId: string, id: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.noticia.findFirst({
      where: { id },
      select: { id: true, ...CAMPOS_DA_NOTICIA, imagemArquivo: { select: { id: true, ...RESUMO_DA_IMAGEM } } },
    }),
  );
}

// --- Categorias ---------------------------------------------------------------

export async function listarCategoriasDoPainel(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.categoriaNoticia.findMany({
      orderBy: [{ ordem: 'asc' }, { nome: 'asc' }],
      select: { id: true, nome: true, slug: true, _count: { select: { noticias: true } } },
    }),
  );
}

export async function salvarCategoria(
  orgaoId: string,
  autor: AutorDaAlteracao,
  dados: { id?: string | null; nome: string; slug: string },
): Promise<ResultadoDaGravacao> {
  try {
    return await comOrgao(orgaoId, async (tx): Promise<ResultadoDaGravacao> => {
      const repetida = await tx.categoriaNoticia.findFirst({
        where: { slug: dados.slug, ...(dados.id ? { NOT: { id: dados.id } } : {}) },
        select: { id: true },
      });
      if (repetida) return { ok: false, erro: 'slug-em-uso' };

      if (!dados.id) {
        const ultima = await tx.categoriaNoticia.aggregate({ _max: { ordem: true } });
        const { id } = await tx.categoriaNoticia.create({
          data: { orgaoId, nome: dados.nome, slug: dados.slug, ordem: (ultima._max.ordem ?? -1) + 1 },
          select: { id: true },
        });
        await registrarAuditoria(tx, orgaoId, autor, {
          acao: 'categoria_noticia.criada',
          entidade: 'categoria_noticia',
          entidadeId: id,
          resumo: `Criou a categoria de notícias “${dados.nome}”`,
          depois: { nome: dados.nome, slug: dados.slug },
        });
        return { ok: true, id };
      }

      const atual = await tx.categoriaNoticia.findFirst({ where: { id: dados.id }, select: { nome: true, slug: true } });
      if (!atual) return { ok: false, erro: 'nao-encontrada' };
      const mudancas = diferencas(atual, { nome: dados.nome, slug: dados.slug });
      if (!mudancas) return { ok: true, id: dados.id };
      await tx.categoriaNoticia.update({ where: { id: dados.id }, data: { nome: dados.nome, slug: dados.slug } });
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'categoria_noticia.alterada',
        entidade: 'categoria_noticia',
        entidadeId: dados.id,
        resumo: `Renomeou a categoria “${atual.nome}” para “${dados.nome}”`,
        ...mudancas,
      });
      return { ok: true, id: dados.id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'slug-em-uso' };
    throw erro;
  }
}

/** Exclui a categoria; as notícias dela ficam sem categoria (não somem). */
export async function excluirCategoria(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<ResultadoDaGravacao> {
  return comOrgao(orgaoId, async (tx): Promise<ResultadoDaGravacao> => {
    const atual = await tx.categoriaNoticia.findFirst({
      where: { id },
      select: { nome: true, slug: true, _count: { select: { noticias: true } } },
    });
    if (!atual) return { ok: false, erro: 'nao-encontrada' };
    await tx.categoriaNoticia.delete({ where: { id } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'categoria_noticia.excluida',
      entidade: 'categoria_noticia',
      entidadeId: id,
      resumo: `Excluiu a categoria “${atual.nome}” (${atual._count.noticias} ${atual._count.noticias === 1 ? 'notícia ficou' : 'notícias ficaram'} sem categoria)`,
      antes: { nome: atual.nome, slug: atual.slug },
    });
    return { ok: true, id };
  });
}
