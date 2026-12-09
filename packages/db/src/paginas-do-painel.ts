/**
 * Páginas no construtor do painel (Fase 6b). A equipe edita o rascunho, que o construtor
 * salva sozinho; responsável e administradores publicam, e cada publicação vira uma
 * versão, que pode voltar como rascunho. A conferência dos blocos fica na Server Action
 * (`problemasDaPagina`, de @portal/blocos); aqui, a gravação e a auditoria, numa só
 * transação.
 */
import { type DadosDaPagina, paginaInicialPadrao } from '@portal/blocos';
import { type AutorDaAlteracao, registrarAuditoria } from './auditoria';
import { Prisma } from './generated/prisma/client';
import { violouUnicidade } from './gravacao';
import { comOrgao, type TransacaoDoOrgao } from './orgao';
import { PAGINA_INICIAL } from './paginas';

/** Quantas versões o construtor lista (as mais recentes). */
export const VERSOES_LISTADAS = 20;

/** Nome da página nas frases do histórico. */
function nomeDaPagina(slug: string): string {
  return slug === PAGINA_INICIAL ? 'a página inicial' : `a página “${slug}”`;
}

function paraJsonDaPagina(dados: unknown): Prisma.InputJsonValue {
  return dados as Prisma.InputJsonValue;
}

/** O que o construtor abre: a página do órgão ou, se ele ainda não tem, a padrão do template. */
export interface PaginaNoConstrutor {
  template: string;
  templateVersao: number;
  publicado: unknown;
  /** `null`: o órgão ainda não tem a página e a vitrine mostra a padrão do template. */
  publicadaEm: Date | null;
  rascunho: unknown;
  rascunhoEm: Date | null;
  rascunhoPor: string | null;
  /** Muda a cada gravação: o construtor recomeça quando volta do servidor com outra. */
  atualizadaEm: Date | null;
}

export async function paginaNoConstrutor(orgaoId: string, slug: string): Promise<PaginaNoConstrutor | null> {
  return comOrgao(orgaoId, async (tx) => {
    const pagina = await tx.pagina.findUnique({
      where: { orgaoId_slug: { orgaoId, slug } },
      select: {
        template: true,
        templateVersao: true,
        publicado: true,
        publicadaEm: true,
        rascunho: true,
        rascunhoEm: true,
        rascunhoPor: true,
        atualizadaEm: true,
      },
    });
    if (pagina) return pagina;

    const config = await tx.orgaoConfig.findUnique({ where: { orgaoId }, select: { template: true, templateVersao: true } });
    if (!config) return null;
    return {
      template: config.template,
      templateVersao: config.templateVersao,
      publicado: paginaInicialPadrao(config.template, config.templateVersao),
      publicadaEm: null,
      rascunho: null,
      rascunhoEm: null,
      rascunhoPor: null,
      atualizadaEm: null,
    };
  });
}

/**
 * A página do órgão, criada com a padrão do template publicada quando ele ainda não tem
 * a sua (órgãos implantados antes da Fase 6): a vitrine continua igual até a publicação.
 */
async function obterOuCriarPagina(tx: TransacaoDoOrgao, orgaoId: string, slug: string) {
  const existente = await tx.pagina.findUnique({
    where: { orgaoId_slug: { orgaoId, slug } },
    select: { id: true, rascunhoEm: true, rascunhoPor: true },
  });
  if (existente) return existente;

  const config = await tx.orgaoConfig.findUnique({ where: { orgaoId }, select: { template: true, templateVersao: true } });
  if (!config) return null;
  return tx.pagina.create({
    data: {
      orgaoId,
      slug,
      titulo: slug === PAGINA_INICIAL ? 'Página inicial' : slug,
      template: config.template,
      templateVersao: config.templateVersao,
      publicado: paraJsonDaPagina(paginaInicialPadrao(config.template, config.templateVersao)),
      publicadaEm: new Date(),
    },
    select: { id: true, rascunhoEm: true, rascunhoPor: true },
  });
}

function mesmoInstante(a: Date | null, b: Date | null): boolean {
  return (a?.getTime() ?? null) === (b?.getTime() ?? null);
}

/** Outra pessoa salvou o rascunho depois da última vez que este construtor salvou. */
export interface ConflitoDeRascunho {
  ok: false;
  erro: 'conflito';
  rascunhoEm: Date | null;
  rascunhoPor: string | null;
}

export type ResultadoDoRascunho = { ok: true; rascunhoEm: Date } | ConflitoDeRascunho | { ok: false; erro: 'nao-encontrado' };

/**
 * Salva o rascunho. `esperado` é o instante do rascunho que o construtor tinha ao abrir
 * (ou da última gravação dele): se o banco tiver outro, alguém salvou no meio, e nada é
 * gravado por cima. Sem auditoria: o construtor salva a cada pausa na digitação, e o
 * histórico registra o que muda o portal (publicar, descartar, restaurar).
 */
export async function salvarRascunhoDaPagina(
  orgaoId: string,
  slug: string,
  autor: AutorDaAlteracao,
  dados: unknown,
  esperado: Date | null,
): Promise<ResultadoDoRascunho> {
  try {
    return await comOrgao(orgaoId, async (tx): Promise<ResultadoDoRascunho> => {
      const pagina = await obterOuCriarPagina(tx, orgaoId, slug);
      if (!pagina) return { ok: false, erro: 'nao-encontrado' };
      if (!mesmoInstante(pagina.rascunhoEm, esperado)) {
        return { ok: false, erro: 'conflito', rascunhoEm: pagina.rascunhoEm, rascunhoPor: pagina.rascunhoPor };
      }

      const agora = new Date();
      // Gravação condicional: se outra gravação entrou depois da leitura, nada muda aqui.
      const { count } = await tx.pagina.updateMany({
        where: { id: pagina.id, rascunhoEm: esperado },
        data: { rascunho: paraJsonDaPagina(dados), rascunhoEm: agora, rascunhoPor: autor.nome },
      });
      if (count === 0) {
        const atual = await tx.pagina.findUnique({ where: { id: pagina.id }, select: { rascunhoEm: true, rascunhoPor: true } });
        return { ok: false, erro: 'conflito', rascunhoEm: atual?.rascunhoEm ?? null, rascunhoPor: atual?.rascunhoPor ?? null };
      }
      return { ok: true, rascunhoEm: agora };
    });
  } catch (erro) {
    // Duas primeiras gravações ao mesmo tempo num órgão sem página: o índice único pega a segunda.
    if (violouUnicidade(erro)) return { ok: false, erro: 'conflito', rascunhoEm: null, rascunhoPor: null };
    throw erro;
  }
}

export type ResultadoDaPublicacao =
  | { ok: true; versaoId: string; publicadaEm: Date }
  | ConflitoDeRascunho
  | { ok: false; erro: 'nao-encontrado' };

/**
 * Publica os blocos (já conferidos e normalizados pela Server Action): a vitrine passa a
 * mostrar estes, o rascunho sai e uma versão é gravada. `esperado`, como no rascunho,
 * impede publicar por cima do rascunho que outra pessoa acabou de salvar.
 */
export async function publicarPagina(
  orgaoId: string,
  slug: string,
  autor: AutorDaAlteracao,
  dados: DadosDaPagina,
  esperado: Date | null,
): Promise<ResultadoDaPublicacao> {
  try {
    return await comOrgao(orgaoId, async (tx): Promise<ResultadoDaPublicacao> => {
      const pagina = await obterOuCriarPagina(tx, orgaoId, slug);
      if (!pagina) return { ok: false, erro: 'nao-encontrado' };
      if (!mesmoInstante(pagina.rascunhoEm, esperado)) {
        return { ok: false, erro: 'conflito', rascunhoEm: pagina.rascunhoEm, rascunhoPor: pagina.rascunhoPor };
      }

      const agora = new Date();
      const { count } = await tx.pagina.updateMany({
        where: { id: pagina.id, rascunhoEm: esperado },
        data: {
          publicado: paraJsonDaPagina(dados),
          publicadaEm: agora,
          rascunho: Prisma.DbNull,
          rascunhoEm: null,
          rascunhoPor: null,
        },
      });
      if (count === 0) {
        const atual = await tx.pagina.findUnique({ where: { id: pagina.id }, select: { rascunhoEm: true, rascunhoPor: true } });
        return { ok: false, erro: 'conflito', rascunhoEm: atual?.rascunhoEm ?? null, rascunhoPor: atual?.rascunhoPor ?? null };
      }

      const versao = await tx.paginaVersao.create({
        data: {
          orgaoId,
          paginaId: pagina.id,
          dados: paraJsonDaPagina(dados),
          publicadaEm: agora,
          publicadaPor: autor.nome,
          usuarioId: autor.usuarioId,
        },
        select: { id: true },
      });
      const tipos = dados.content.map((bloco) => bloco.type);
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'pagina.publicada',
        entidade: 'pagina',
        entidadeId: pagina.id,
        resumo: `Publicou ${nomeDaPagina(slug)} (${tipos.length} ${tipos.length === 1 ? 'bloco' : 'blocos'})`,
        // Os blocos ficam na versão; aqui, o suficiente para achar a versão e ver a forma da página.
        depois: { versao: versao.id, blocos: tipos },
      });
      return { ok: true, versaoId: versao.id, publicadaEm: agora };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'conflito', rascunhoEm: null, rascunhoPor: null };
    throw erro;
  }
}

/** Joga fora o rascunho: o construtor volta à versão publicada. */
export async function descartarRascunhoDaPagina(orgaoId: string, slug: string, autor: AutorDaAlteracao): Promise<void> {
  await comOrgao(orgaoId, async (tx) => {
    const pagina = await tx.pagina.findUnique({
      where: { orgaoId_slug: { orgaoId, slug } },
      select: { id: true, rascunhoEm: true, rascunhoPor: true },
    });
    if (!pagina?.rascunhoEm) return;
    await tx.pagina.update({
      where: { id: pagina.id },
      data: { rascunho: Prisma.DbNull, rascunhoEm: null, rascunhoPor: null },
    });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'pagina.rascunho_descartado',
      entidade: 'pagina',
      entidadeId: pagina.id,
      resumo: `Descartou o rascunho d${nomeDaPagina(slug)}`,
      antes: { rascunhoEm: pagina.rascunhoEm.toISOString(), rascunhoPor: pagina.rascunhoPor },
    });
  });
}

export interface VersaoDaPagina {
  id: string;
  publicadaEm: Date;
  publicadaPor: string;
  /** Quantos blocos a versão tem (para a lista). */
  blocos: number;
}

/** As versões publicadas, da mais recente para a mais antiga. */
export async function listarVersoesDaPagina(orgaoId: string, slug: string, limite = VERSOES_LISTADAS): Promise<VersaoDaPagina[]> {
  return comOrgao(orgaoId, async (tx) => {
    const versoes = await tx.paginaVersao.findMany({
      where: { pagina: { slug } },
      orderBy: { publicadaEm: 'desc' },
      take: limite,
      select: { id: true, publicadaEm: true, publicadaPor: true, dados: true },
    });
    return versoes.map(({ dados, ...versao }) => {
      const conteudo = dados && typeof dados === 'object' && !Array.isArray(dados) ? dados.content : null;
      return { ...versao, blocos: Array.isArray(conteudo) ? conteudo.length : 0 };
    });
  });
}

/**
 * Traz uma versão publicada de volta como rascunho (o que está publicado não muda). A
 * versão é procurada dentro do órgão: a de outro órgão não aparece (RLS).
 */
export async function restaurarVersaoDaPagina(
  orgaoId: string,
  slug: string,
  versaoId: string,
  autor: AutorDaAlteracao,
): Promise<{ ok: true; rascunhoEm: Date } | { ok: false; erro: 'nao-encontrada' }> {
  return comOrgao(orgaoId, async (tx) => {
    const versao = await tx.paginaVersao.findFirst({
      where: { id: versaoId, pagina: { slug } },
      select: { id: true, paginaId: true, dados: true, publicadaEm: true, publicadaPor: true },
    });
    if (!versao) return { ok: false as const, erro: 'nao-encontrada' as const };

    const agora = new Date();
    await tx.pagina.update({
      where: { id: versao.paginaId },
      data: { rascunho: paraJsonDaPagina(versao.dados), rascunhoEm: agora, rascunhoPor: autor.nome },
    });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'pagina.versao_restaurada',
      entidade: 'pagina',
      entidadeId: versao.paginaId,
      resumo: `Trouxe de volta, como rascunho, uma versão d${nomeDaPagina(slug)} publicada por ${versao.publicadaPor}`,
      depois: { versao: versao.id, publicadaEm: versao.publicadaEm.toISOString() },
    });
    return { ok: true as const, rascunhoEm: agora };
  });
}
