import { comOrgao } from './orgao';

export const NOTICIAS_POR_PAGINA = 9;

/** Notícia visível na vitrine: publicada e com data de publicação no passado (agendadas não aparecem). */
function visivelNaVitrine() {
  return { status: 'PUBLICADA' as const, publicadaEm: { lte: new Date() } };
}

const RESUMO_DA_NOTICIA = {
  titulo: true,
  slug: true,
  resumo: true,
  publicadaEm: true,
  imagemUrl: true,
  imagemDescricao: true,
  categoria: { select: { nome: true, slug: true } },
} as const;

export async function listarNoticiasPublicadas(orgaoId: string, pagina = 1, porPagina = NOTICIAS_POR_PAGINA) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  return comOrgao(orgaoId, async (tx) => {
    const where = visivelNaVitrine();
    const total = await tx.noticia.count({ where });
    const itens = await tx.noticia.findMany({
      where,
      orderBy: { publicadaEm: 'desc' },
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: RESUMO_DA_NOTICIA,
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}

export type ResumoDeNoticia = Awaited<ReturnType<typeof listarNoticiasPublicadas>>['itens'][number];

export async function obterNoticiaPublicada(orgaoId: string, slug: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.noticia.findFirst({
      where: { slug, ...visivelNaVitrine() },
      include: { categoria: { select: { nome: true, slug: true } } },
    }),
  );
}

export async function listarVereadores(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.vereador.findMany({
      where: { ativo: true },
      orderBy: [{ ordem: 'asc' }, { nome: 'asc' }],
      select: { nome: true, slug: true, partido: true, fotoUrl: true, cargoNaMesa: { select: { cargo: true } } },
    }),
  );
}

export async function obterVereador(orgaoId: string, slug: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.vereador.findFirst({
      where: { slug, ativo: true },
      include: {
        cargoNaMesa: { select: { cargo: true, mandato: true } },
        comissoes: {
          where: { comissao: { ativa: true } },
          orderBy: { ordem: 'asc' },
          select: { funcao: true, comissao: { select: { nome: true, slug: true } } },
        },
      },
    }),
  );
}

export async function obterMesaDiretora(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.membroMesaDiretora.findMany({
      where: { vereador: { ativo: true } },
      orderBy: { ordem: 'asc' },
      select: {
        cargo: true,
        mandato: true,
        vereador: { select: { nome: true, slug: true, partido: true, fotoUrl: true } },
      },
    }),
  );
}

export async function listarComissoes(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.comissao.findMany({
      where: { ativa: true },
      orderBy: [{ ordem: 'asc' }, { nome: 'asc' }],
      select: {
        nome: true,
        slug: true,
        descricao: true,
        membros: {
          where: { vereador: { ativo: true } },
          orderBy: [{ funcao: 'asc' }, { ordem: 'asc' }],
          select: { funcao: true, vereador: { select: { nome: true, slug: true, partido: true } } },
        },
      },
    }),
  );
}
