/**
 * Páginas montadas com blocos (Fase 6). A vitrine lê só o publicado (o rascunho fica
 * fora da permissão dela); o painel grava rascunho e publicação (Fase 6b).
 */
import { type DadosDaPagina, paginaInicialPadrao } from '@portal/blocos';
import type { Prisma } from './generated/prisma/client';
import { comOrgao } from './orgao';

/** Slug da página inicial. */
export const PAGINA_INICIAL = 'inicio';

/**
 * O que a vitrine lê de uma página: só as colunas publicadas, e só se ela está no ar
 * (página própria criada e ainda não publicada, ou tirada do ar, não aparece).
 */
export async function paginaPublicada(orgaoId: string, slug: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.pagina.findUnique({
      where: { orgaoId_slug: { orgaoId, slug }, publicada: true },
      select: { titulo: true, template: true, templateVersao: true, publicado: true, publicadaEm: true },
    }),
  );
}

/**
 * As páginas próprias no ar entre estas (o menu do portal guarda o id, Fase 8b): endereço e
 * título. A de outro órgão o RLS esconde, e a fora do ar fica de fora.
 */
export async function paginasPropriasNoAr(orgaoId: string, ids: readonly string[]): Promise<{ id: string; slug: string; titulo: string }[]> {
  if (ids.length === 0) return [];
  return comOrgao(orgaoId, (tx) =>
    tx.pagina.findMany({
      where: { id: { in: [...new Set(ids)] }, publicada: true, slug: { not: PAGINA_INICIAL } },
      select: { id: true, slug: true, titulo: true },
    }),
  );
}

/** As páginas próprias no ar (Fase 8a), para o mapa do site: endereço e título. */
export async function paginasPropriasPublicadas(orgaoId: string): Promise<{ slug: string; titulo: string }[]> {
  return comOrgao(orgaoId, (tx) =>
    tx.pagina.findMany({
      where: { publicada: true, slug: { not: PAGINA_INICIAL } },
      select: { slug: true, titulo: true },
      orderBy: { titulo: 'asc' },
    }),
  );
}

/**
 * A página inicial do template, como o órgão recebe na implantação: dali em diante ela
 * é dele, e mudanças na página padrão do template não mexem nela.
 */
export function paginaInicialDaImplantacao(orgaoId: string, template: string, versao: number): Prisma.PaginaUncheckedCreateInput {
  const dados: DadosDaPagina = paginaInicialPadrao(template, versao);
  return {
    orgaoId,
    slug: PAGINA_INICIAL,
    titulo: 'Página inicial',
    template,
    templateVersao: versao,
    publicado: dados as unknown as Prisma.InputJsonValue,
  };
}
