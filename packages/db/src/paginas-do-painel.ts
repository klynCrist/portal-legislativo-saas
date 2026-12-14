/**
 * Páginas no construtor do painel (Fase 6b). A equipe edita o rascunho, que o construtor
 * salva sozinho; responsável e administradores publicam, e cada publicação vira uma
 * versão, que pode voltar como rascunho. A conferência dos blocos fica na Server Action
 * (`problemasDaPagina`, de @portal/blocos); aqui, a gravação e a auditoria, numa só
 * transação.
 */
import {
  type DadosDaPagina,
  paginaEmBranco,
  paginaInicialPadrao,
  TAMANHO_DO_TITULO_DA_PAGINA,
  textoDaPagina,
  tituloDaPagina,
} from '@portal/blocos';
import { type AutorDaAlteracao, registrarAuditoria } from './auditoria';
import { Prisma } from './generated/prisma/client';
import { violouUnicidade } from './gravacao';
import { comOrgao, type TransacaoDoOrgao } from './orgao';
import { PAGINA_INICIAL } from './paginas';
import { problemaDoEnderecoDaPagina } from './rotulos';

/** Quantas versões o construtor lista (as mais recentes). */
export const VERSOES_LISTADAS = 20;

/** Nome da página nas frases do histórico. */
/** Como a página aparece no histórico: "a página inicial" ou "a página “História da Câmara”". */
function nomeDaPagina(slug: string, titulo?: string | null): string {
  return slug === PAGINA_INICIAL ? 'a página inicial' : `a página “${titulo || slug}”`;
}

function paraJsonDaPagina(dados: unknown): Prisma.InputJsonValue {
  return dados as Prisma.InputJsonValue;
}

/** O que o construtor abre: a página do órgão ou, se ele ainda não tem, a padrão do template. */
export interface PaginaNoConstrutor {
  /** Título publicado ("Página inicial" na inicial). O do rascunho fica nos dados. */
  titulo: string;
  /** Página própria no ar (a inicial está sempre). */
  publicada: boolean;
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
        titulo: true,
        publicada: true,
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
    // Só a inicial tem padrão do template; página própria que não existe não abre.
    if (slug !== PAGINA_INICIAL) return null;

    const config = await tx.orgaoConfig.findUnique({ where: { orgaoId }, select: { template: true, templateVersao: true } });
    if (!config) return null;
    return {
      titulo: 'Página inicial',
      publicada: true,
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
  // Página própria é criada pelo painel (`criarPaginaPropria`), nunca aqui.
  if (slug !== PAGINA_INICIAL) return null;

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
      // Página própria: o título é o do construtor, e publicar põe (ou põe de volta) no ar.
      const titulo = slug === PAGINA_INICIAL ? null : tituloDaPagina(dados) || 'Página';
      const { count } = await tx.pagina.updateMany({
        where: { id: pagina.id, rascunhoEm: esperado },
        data: {
          publicado: paraJsonDaPagina(dados),
          publicadaEm: agora,
          rascunho: Prisma.DbNull,
          rascunhoEm: null,
          rascunhoPor: null,
          ...(titulo ? { titulo } : {}),
          publicada: true,
          textoBusca: textoDaPagina(dados),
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
      const blocos = `${tipos.length} ${tipos.length === 1 ? 'bloco' : 'blocos'}`;
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'pagina.publicada',
        entidade: 'pagina',
        entidadeId: pagina.id,
        resumo: `Publicou ${nomeDaPagina(slug, titulo)} (${titulo ? `/${slug}, ` : ''}${blocos})`,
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
      select: { id: true, titulo: true, rascunhoEm: true, rascunhoPor: true },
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
      resumo: `Descartou o rascunho d${nomeDaPagina(slug, pagina.titulo)}`,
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
      select: { id: true, paginaId: true, dados: true, publicadaEm: true, publicadaPor: true, pagina: { select: { titulo: true } } },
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
      resumo: `Trouxe de volta, como rascunho, uma versão d${nomeDaPagina(slug, versao.pagina.titulo)} publicada por ${versao.publicadaPor}`,
      depois: { versao: versao.id, publicadaEm: versao.publicadaEm.toISOString() },
    });
    return { ok: true as const, rascunhoEm: agora };
  });
}

/* ------------------------------------------------------------------------------------ */
/* Páginas próprias (Fase 8a): o órgão cria páginas além da inicial, no endereço da raiz. */
/* ------------------------------------------------------------------------------------ */

/** Uma página na lista do painel (a inicial primeiro). */
export interface PaginaNaLista {
  /** Fica o mesmo quando o endereço muda (a tela usa como chave da linha). */
  id: string;
  slug: string;
  titulo: string;
  /** No ar na vitrine (a inicial está sempre). */
  publicada: boolean;
  /** Quantas vezes foi publicada: 0 é página própria que nunca foi ao ar. */
  versoes: number;
  publicadaEm: Date;
  rascunhoEm: Date | null;
  rascunhoPor: string | null;
}

export async function listarPaginasDoPainel(orgaoId: string): Promise<PaginaNaLista[]> {
  return comOrgao(orgaoId, async (tx) => {
    const paginas = await tx.pagina.findMany({
      select: {
        id: true,
        slug: true,
        titulo: true,
        publicada: true,
        publicadaEm: true,
        rascunhoEm: true,
        rascunhoPor: true,
        _count: { select: { versoes: true } },
      },
      orderBy: { titulo: 'asc' },
    });
    const lista = paginas.map(({ _count, ...pagina }) => ({ ...pagina, versoes: _count.versoes }));
    return [...lista.filter((p) => p.slug === PAGINA_INICIAL), ...lista.filter((p) => p.slug !== PAGINA_INICIAL)];
  });
}

/** Título de página própria: sem espaços nas pontas e no tamanho do construtor. */
function problemaDoTitulo(titulo: string): string | null {
  if (!titulo) return 'Escreva o título da página.';
  if (titulo.length > TAMANHO_DO_TITULO_DA_PAGINA) return `O título pode ter até ${TAMANHO_DO_TITULO_DA_PAGINA} caracteres.`;
  return null;
}

/** Páginas próprias por órgão: bem mais do que um portal usa, e a lista do painel continua curta. */
export const MAXIMO_DE_PAGINAS_PROPRIAS = 100;

export type ResultadoDaCriacaoDaPagina =
  | { ok: true; endereco: string }
  | { ok: false; erro: 'titulo-invalido' | 'endereco-invalido' | 'limite'; mensagem: string }
  | { ok: false; erro: 'endereco-em-uso' | 'nao-encontrado' };

/**
 * Cria uma página própria fora do ar, sem blocos: a equipe monta no construtor e
 * responsável ou administrador publica. O endereço não pode ser de página pronta.
 */
export async function criarPaginaPropria(
  orgaoId: string,
  autor: AutorDaAlteracao,
  dados: { titulo: string; endereco: string },
): Promise<ResultadoDaCriacaoDaPagina> {
  const titulo = dados.titulo.trim();
  const endereco = dados.endereco.trim();
  const problemaNoTitulo = problemaDoTitulo(titulo);
  if (problemaNoTitulo) return { ok: false, erro: 'titulo-invalido', mensagem: problemaNoTitulo };
  const problemaNoEndereco = problemaDoEnderecoDaPagina(endereco);
  if (problemaNoEndereco) return { ok: false, erro: 'endereco-invalido', mensagem: problemaNoEndereco };

  try {
    return await comOrgao(orgaoId, async (tx): Promise<ResultadoDaCriacaoDaPagina> => {
      const config = await tx.orgaoConfig.findUnique({ where: { orgaoId }, select: { template: true, templateVersao: true } });
      if (!config) return { ok: false, erro: 'nao-encontrado' };
      const proprias = await tx.pagina.count({ where: { orgaoId, slug: { not: PAGINA_INICIAL } } });
      if (proprias >= MAXIMO_DE_PAGINAS_PROPRIAS) {
        return {
          ok: false,
          erro: 'limite',
          mensagem: `O órgão chegou ao limite de ${MAXIMO_DE_PAGINAS_PROPRIAS} páginas. Exclua uma que não usa mais para criar outra.`,
        };
      }
      const pagina = await tx.pagina.create({
        data: {
          orgaoId,
          slug: endereco,
          titulo,
          template: config.template,
          templateVersao: config.templateVersao,
          publicado: paraJsonDaPagina(paginaEmBranco(titulo)),
          publicada: false,
        },
        select: { id: true },
      });
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'pagina.criada',
        entidade: 'pagina',
        entidadeId: pagina.id,
        resumo: `Criou a página “${titulo}” (/${endereco}), ainda fora do ar`,
        depois: { titulo, endereco },
      });
      return { ok: true, endereco };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'endereco-em-uso' };
    throw erro;
  }
}

export type ResultadoDaMudancaDeEndereco =
  | { ok: true; endereco: string }
  | { ok: false; erro: 'endereco-invalido'; mensagem: string }
  | { ok: false; erro: 'endereco-em-uso' | 'nao-encontrada' };

/** Muda o endereço de uma página própria (os links para o antigo deixam de funcionar). */
export async function alterarEnderecoDaPagina(
  orgaoId: string,
  autor: AutorDaAlteracao,
  enderecoAtual: string,
  novoEndereco: string,
): Promise<ResultadoDaMudancaDeEndereco> {
  const endereco = novoEndereco.trim();
  const problema = problemaDoEnderecoDaPagina(endereco);
  if (problema) return { ok: false, erro: 'endereco-invalido', mensagem: problema };
  if (enderecoAtual === PAGINA_INICIAL) return { ok: false, erro: 'nao-encontrada' };

  try {
    return await comOrgao(orgaoId, async (tx): Promise<ResultadoDaMudancaDeEndereco> => {
      const pagina = await tx.pagina.findUnique({
        where: { orgaoId_slug: { orgaoId, slug: enderecoAtual } },
        select: { id: true, titulo: true },
      });
      if (!pagina) return { ok: false, erro: 'nao-encontrada' };
      if (endereco === enderecoAtual) return { ok: true, endereco };
      await tx.pagina.update({ where: { id: pagina.id }, data: { slug: endereco } });
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'pagina.endereco_alterado',
        entidade: 'pagina',
        entidadeId: pagina.id,
        resumo: `Mudou o endereço da página “${pagina.titulo}” de /${enderecoAtual} para /${endereco}`,
        antes: { endereco: enderecoAtual },
        depois: { endereco },
      });
      return { ok: true, endereco };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'endereco-em-uso' };
    throw erro;
  }
}

/** Tira uma página própria do ar: some da vitrine, e publicar de novo a põe de volta. */
export async function tirarPaginaDoAr(orgaoId: string, autor: AutorDaAlteracao, endereco: string): Promise<boolean> {
  if (endereco === PAGINA_INICIAL) return false;
  return comOrgao(orgaoId, async (tx) => {
    const pagina = await tx.pagina.findUnique({
      where: { orgaoId_slug: { orgaoId, slug: endereco } },
      select: { id: true, titulo: true, publicada: true },
    });
    if (!pagina?.publicada) return false;
    await tx.pagina.update({ where: { id: pagina.id }, data: { publicada: false } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'pagina.despublicada',
      entidade: 'pagina',
      entidadeId: pagina.id,
      resumo: `Tirou do ar a página “${pagina.titulo}” (/${endereco})`,
      antes: { publicada: true },
      depois: { publicada: false },
    });
    return true;
  });
}

/**
 * Exclui uma página própria, com as versões (a inicial nunca). A página inteira fica no
 * histórico, como nas outras exclusões do painel.
 */
export async function excluirPaginaPropria(orgaoId: string, autor: AutorDaAlteracao, endereco: string): Promise<boolean> {
  if (endereco === PAGINA_INICIAL) return false;
  return comOrgao(orgaoId, async (tx) => {
    const pagina = await tx.pagina.findUnique({
      where: { orgaoId_slug: { orgaoId, slug: endereco } },
      select: { id: true, slug: true, titulo: true, publicada: true, publicado: true, publicadaEm: true, rascunho: true },
    });
    if (!pagina) return false;
    await tx.pagina.delete({ where: { id: pagina.id } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'pagina.excluida',
      entidade: 'pagina',
      entidadeId: pagina.id,
      resumo: `Excluiu a página “${pagina.titulo}” (/${endereco})`,
      antes: {
        endereco: pagina.slug,
        titulo: pagina.titulo,
        publicada: pagina.publicada,
        publicadaEm: pagina.publicadaEm.toISOString(),
        publicado: pagina.publicado,
        rascunho: pagina.rascunho,
      },
    });
    return true;
  });
}
