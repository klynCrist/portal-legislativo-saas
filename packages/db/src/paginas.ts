/**
 * Páginas montadas com blocos (Fase 6). A vitrine lê só o publicado (o rascunho fica
 * fora da permissão dela); o painel grava rascunho e publicação (Fase 6b).
 */
import { type DadosDaPagina, paginaInicialPadrao } from '@portal/blocos';
import type { Prisma } from './generated/prisma/client';
import { comOrgao } from './orgao';

/** Slug da página inicial. */
export const PAGINA_INICIAL = 'inicio';

/** O que a vitrine lê de uma página: só as colunas publicadas. */
export async function paginaPublicada(orgaoId: string, slug: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.pagina.findUnique({
      where: { orgaoId_slug: { orgaoId, slug } },
      select: { titulo: true, template: true, templateVersao: true, publicado: true, publicadaEm: true },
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
