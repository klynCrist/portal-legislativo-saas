import { RESUMO_DA_IMAGEM, RESUMO_DO_ARQUIVO } from './arquivos';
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
  imagemArquivo: { select: RESUMO_DA_IMAGEM },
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
      include: { categoria: { select: { nome: true, slug: true } }, imagemArquivo: { select: RESUMO_DA_IMAGEM } },
    }),
  );
}

/** Foto do vereador: a enviada pelo painel (com as versões reduzidas) ou a do conteúdo migrado. */
const FOTO_DO_VEREADOR = { fotoUrl: true, fotoArquivo: { select: RESUMO_DA_IMAGEM } } as const;

export async function listarVereadores(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.vereador.findMany({
      where: { ativo: true },
      orderBy: [{ ordem: 'asc' }, { nome: 'asc' }],
      select: { nome: true, slug: true, partido: true, ...FOTO_DO_VEREADOR, cargoNaMesa: { select: { cargo: true } } },
    }),
  );
}

export async function obterVereador(orgaoId: string, slug: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.vereador.findFirst({
      where: { slug, ativo: true },
      include: {
        fotoArquivo: { select: RESUMO_DA_IMAGEM },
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
        vereador: { select: { nome: true, slug: true, partido: true, ...FOTO_DO_VEREADOR } },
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
          // Presidente, vice, relator e membros (ordem do enum); na mesma função, por nome.
          orderBy: [{ funcao: 'asc' }, { ordem: 'asc' }, { vereador: { nome: 'asc' } }],
          select: { funcao: true, vereador: { select: { nome: true, slug: true, partido: true } } },
        },
      },
    }),
  );
}

// --- Agenda -----------------------------------------------------------------

const RESUMO_DO_EVENTO = {
  id: true,
  titulo: true,
  tipo: true,
  descricao: true,
  inicio: true,
  fim: true,
  local: true,
  linkTransmissao: true,
} as const;

/** Ainda não terminou em `instante`: o fim (ou o início, quando não há fim) vem depois. */
function terminaDepoisDe(instante: Date) {
  return [{ fim: { gte: instante } }, { fim: null, inicio: { gte: instante } }];
}

/** Eventos publicados que tocam o intervalo [de, ate), por ordem de início. */
export async function listarEventosEntre(orgaoId: string, de: Date, ate: Date) {
  return comOrgao(orgaoId, (tx) =>
    tx.evento.findMany({
      where: { publicado: true, inicio: { lt: ate }, OR: terminaDepoisDe(de) },
      orderBy: [{ inicio: 'asc' }, { titulo: 'asc' }],
      select: RESUMO_DO_EVENTO,
      take: 500,
    }),
  );
}

export type ResumoDeEvento = Awaited<ReturnType<typeof listarEventosEntre>>[number];

/** Próximos eventos (e os que estão acontecendo) a partir de `aPartirDe`, ex.: o começo do dia no fuso do órgão. */
export async function listarProximosEventos(orgaoId: string, aPartirDe: Date, limite = 3) {
  return comOrgao(orgaoId, (tx) =>
    tx.evento.findMany({
      where: { publicado: true, OR: terminaDepoisDe(aPartirDe) },
      orderBy: [{ inicio: 'asc' }, { titulo: 'asc' }],
      select: RESUMO_DO_EVENTO,
      take: limite,
    }),
  );
}

// --- Transparência ----------------------------------------------------------

/** Itens publicados, na ordem das seções (enum `CategoriaTransparencia`); arquivos mais novos primeiro. */
export async function listarTransparencia(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.itemTransparencia.findMany({
      where: { publicado: true },
      orderBy: [{ categoria: 'asc' }, { ordem: 'asc' }, { data: { sort: 'desc', nulls: 'last' } }, { titulo: 'asc' }],
      select: {
        id: true,
        categoria: true,
        titulo: true,
        descricao: true,
        url: true,
        formato: true,
        bytes: true,
        referencia: true,
        data: true,
        arquivo: { select: RESUMO_DO_ARQUIVO },
      },
    }),
  );
}

export type ItemDeTransparencia = Awaited<ReturnType<typeof listarTransparencia>>[number];
