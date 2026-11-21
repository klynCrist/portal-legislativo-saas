/**
 * Documentos legislativos e seus tipos no Painel do Órgão. O tipo e o PDF precisam
 * ser do mesmo órgão (o RLS esconde os dos outros, então a busca volta vazia) e a
 * auditoria vai na mesma transação da alteração.
 */
import { arquivoDoOrgao, RESUMO_DO_ARQUIVO } from './arquivos';
import { type AutorDaAlteracao, diferencas, paraJson, registrarAuditoria } from './auditoria';
import type { Prisma } from './generated/prisma/client';
import { mudancaDePublicacao, type Resultado, type SituacaoDePublicacao, violouUnicidade } from './gravacao';
import { comOrgao, type TransacaoDoOrgao } from './orgao';
import { tituloDoDocumento } from './rotulos';

export interface DadosDoDocumento {
  tipoId: string;
  numero: number;
  ano: number;
  ementa: string;
  /** Data civil, à meia-noite UTC (coluna `@db.Date`). */
  data: Date;
  autoria: string | null;
  situacao: string | null;
  /** PDF enviado pelo painel (do mesmo órgão). */
  arquivoId: string | null;
  /** Texto integral em outro site; não é gravado quando há PDF enviado. */
  arquivoUrl: string | null;
  publicado: boolean;
}

export type ErroDoDocumento = 'tipo-inexistente' | 'numero-em-uso' | 'arquivo-inexistente' | 'nao-encontrado';

const CAMPOS_DO_DOCUMENTO = {
  tipoId: true,
  numero: true,
  ano: true,
  ementa: true,
  data: true,
  autoria: true,
  situacao: true,
  arquivoId: true,
  arquivoUrl: true,
  publicado: true,
} as const;

/**
 * O que vai para as colunas do texto integral. Com PDF enviado, o link externo sai.
 * O formato e o tamanho do link externo (vindos da migração do conteúdo) só ficam
 * enquanto o link for o mesmo: de um link novo, não se sabe.
 */
function colunasDoTextoIntegral(dados: DadosDoDocumento, linkAtual: string | null | undefined) {
  const arquivoUrl = dados.arquivoId ? null : dados.arquivoUrl;
  if (arquivoUrl !== null && arquivoUrl === linkAtual) return { ...dados, arquivoUrl };
  return { ...dados, arquivoUrl, arquivoFormato: null, arquivoBytes: null };
}

/** Confere tipo e PDF; devolve o nome do tipo para o resumo da auditoria. */
async function conferirReferencias(
  tx: TransacaoDoOrgao,
  dados: DadosDoDocumento,
  id: string | null,
): Promise<{ ok: true; tipo: string } | { ok: false; erro: ErroDoDocumento }> {
  const tipo = await tx.tipoDocumento.findFirst({ where: { id: dados.tipoId }, select: { nome: true } });
  if (!tipo) return { ok: false, erro: 'tipo-inexistente' };
  if (dados.arquivoId && !(await arquivoDoOrgao(tx, dados.arquivoId, 'pdf'))) return { ok: false, erro: 'arquivo-inexistente' };
  const repetido = await tx.documentoLegislativo.findFirst({
    where: { tipoId: dados.tipoId, ano: dados.ano, numero: dados.numero, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (repetido) return { ok: false, erro: 'numero-em-uso' };
  return { ok: true, tipo: tipo.nome };
}

export async function criarDocumento(
  orgaoId: string,
  autor: AutorDaAlteracao,
  dados: DadosDoDocumento,
): Promise<Resultado<ErroDoDocumento>> {
  try {
    return await comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoDocumento>> => {
      const conferido = await conferirReferencias(tx, dados, null);
      if (!conferido.ok) return conferido;

      const colunas = colunasDoTextoIntegral(dados, undefined);
      const { id } = await tx.documentoLegislativo.create({ data: { orgaoId, ...colunas }, select: { id: true } });
      const { acao, verbo } = mudancaDePublicacao(null, dados.publicado);
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: `documento_legislativo.${acao}`,
        entidade: 'documento_legislativo',
        entidadeId: id,
        resumo: `${verbo} o documento “${tituloDoDocumento({ tipo: conferido.tipo, ...dados })}”`,
        depois: paraJson(colunas),
      });
      return { ok: true, id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'numero-em-uso' };
    throw erro;
  }
}

export async function atualizarDocumento(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  dados: DadosDoDocumento,
): Promise<Resultado<ErroDoDocumento>> {
  try {
    return await comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoDocumento>> => {
      const atual = await tx.documentoLegislativo.findFirst({ where: { id }, select: CAMPOS_DO_DOCUMENTO });
      if (!atual) return { ok: false, erro: 'nao-encontrado' };
      const conferido = await conferirReferencias(tx, dados, id);
      if (!conferido.ok) return conferido;

      const colunas = colunasDoTextoIntegral(dados, atual.arquivoUrl);
      const mudancas = diferencas(atual, { ...dados, arquivoUrl: colunas.arquivoUrl });
      if (!mudancas) return { ok: true, id };

      await tx.documentoLegislativo.update({ where: { id }, data: colunas });
      const { acao, verbo } = mudancaDePublicacao(atual.publicado, dados.publicado);
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: `documento_legislativo.${acao}`,
        entidade: 'documento_legislativo',
        entidadeId: id,
        resumo: `${verbo} o documento “${tituloDoDocumento({ tipo: conferido.tipo, ...dados })}”`,
        ...mudancas,
      });
      return { ok: true, id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'numero-em-uso' };
    throw erro;
  }
}

export async function excluirDocumento(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<Resultado<ErroDoDocumento>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoDocumento>> => {
    const atual = await tx.documentoLegislativo.findFirst({ where: { id }, include: { tipo: { select: { nome: true } } } });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    await tx.documentoLegislativo.delete({ where: { id } });
    // O registro inteiro fica na auditoria (o PDF continua guardado: dá para refazer).
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'documento_legislativo.excluido',
      entidade: 'documento_legislativo',
      entidadeId: id,
      resumo: `Excluiu o documento “${tituloDoDocumento({ tipo: atual.tipo.nome, numero: atual.numero, ano: atual.ano })}”`,
      antes: paraJson(atual),
    });
    return { ok: true, id };
  });
}

export const DOCUMENTOS_DO_PAINEL_POR_PAGINA = 20;

export interface FiltrosDosDocumentos {
  tipoId?: string | null;
  ano?: number | null;
  situacao?: SituacaoDePublicacao | null;
  /** Número ("12" ou "12/2026") ou trecho da ementa ou da autoria. */
  busca?: string | null;
}

function condicaoDaBusca(busca: string): Prisma.DocumentoLegislativoWhereInput {
  const numero = /^(\d{1,7})(?:\/(\d{4}))?$/.exec(busca);
  if (numero) return { numero: Number(numero[1]), ...(numero[2] ? { ano: Number(numero[2]) } : {}) };
  return {
    OR: [{ ementa: { contains: busca, mode: 'insensitive' } }, { autoria: { contains: busca, mode: 'insensitive' } }],
  };
}

/** Todos os documentos do órgão (inclusive os não publicados), do mais recente ao mais antigo. */
export async function listarDocumentosDoPainel(
  orgaoId: string,
  filtros: FiltrosDosDocumentos,
  pagina = 1,
  porPagina = DOCUMENTOS_DO_PAINEL_POR_PAGINA,
) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  const condicoes: Prisma.DocumentoLegislativoWhereInput[] = [];
  if (filtros.tipoId) condicoes.push({ tipoId: filtros.tipoId });
  if (filtros.ano) condicoes.push({ ano: filtros.ano });
  if (filtros.situacao) condicoes.push({ publicado: filtros.situacao === 'publicado' });
  if (filtros.busca) condicoes.push(condicaoDaBusca(filtros.busca));
  const where: Prisma.DocumentoLegislativoWhereInput = { AND: condicoes };

  return comOrgao(orgaoId, async (tx) => {
    const total = await tx.documentoLegislativo.count({ where });
    const itens = await tx.documentoLegislativo.findMany({
      where,
      orderBy: [{ data: 'desc' }, { ano: 'desc' }, { numero: 'desc' }, { id: 'asc' }],
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: {
        id: true,
        numero: true,
        ano: true,
        ementa: true,
        data: true,
        situacao: true,
        publicado: true,
        arquivoId: true,
        arquivoUrl: true,
        tipo: { select: { nome: true } },
      },
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}

export async function obterDocumentoDoPainel(orgaoId: string, id: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.documentoLegislativo.findFirst({
      where: { id },
      select: {
        id: true,
        ...CAMPOS_DO_DOCUMENTO,
        tipo: { select: { nome: true, slug: true } },
        arquivo: { select: { id: true, ...RESUMO_DO_ARQUIVO } },
      },
    }),
  );
}

/** Anos que têm documento (publicado ou não), para o filtro da lista. */
export async function listarAnosDosDocumentos(orgaoId: string): Promise<number[]> {
  const linhas = await comOrgao(orgaoId, (tx) =>
    tx.documentoLegislativo.findMany({ distinct: ['ano'], orderBy: { ano: 'desc' }, select: { ano: true } }),
  );
  return linhas.map((linha) => linha.ano);
}

/** Para a página inicial do painel. */
export async function resumoDosDocumentos(orgaoId: string): Promise<{ publicados: number; rascunhos: number }> {
  return comOrgao(orgaoId, async (tx) => ({
    publicados: await tx.documentoLegislativo.count({ where: { publicado: true } }),
    rascunhos: await tx.documentoLegislativo.count({ where: { publicado: false } }),
  }));
}

// --- Tipos de documento ----------------------------------------------------------

export type ErroDoTipo = 'nome-em-uso' | 'tipo-em-uso' | 'nao-encontrado';

export async function listarTiposDeDocumento(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.tipoDocumento.findMany({
      orderBy: [{ ordem: 'asc' }, { nome: 'asc' }],
      select: { id: true, nome: true, slug: true, _count: { select: { documentos: true } } },
    }),
  );
}

/**
 * Cria (sem `id`) ou renomeia (com `id`) um tipo. O `slug` só é usado na criação:
 * ele faz parte do endereço permanente dos documentos (/documentos/{tipo}/{ano}/{número}),
 * então renomear não muda o endereço e nenhum link quebra.
 */
export async function salvarTipoDeDocumento(
  orgaoId: string,
  autor: AutorDaAlteracao,
  dados: { id?: string | null; nome: string; slug: string },
): Promise<Resultado<ErroDoTipo>> {
  try {
    return await comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoTipo>> => {
      const repetido = await tx.tipoDocumento.findFirst({
        where: {
          OR: [{ nome: { equals: dados.nome, mode: 'insensitive' } }, ...(dados.id ? [] : [{ slug: dados.slug }])],
          ...(dados.id ? { NOT: { id: dados.id } } : {}),
        },
        select: { id: true },
      });
      if (repetido) return { ok: false, erro: 'nome-em-uso' };

      if (!dados.id) {
        const ultimo = await tx.tipoDocumento.aggregate({ _max: { ordem: true } });
        const { id } = await tx.tipoDocumento.create({
          data: { orgaoId, nome: dados.nome, slug: dados.slug, ordem: (ultimo._max.ordem ?? -1) + 1 },
          select: { id: true },
        });
        await registrarAuditoria(tx, orgaoId, autor, {
          acao: 'tipo_documento.criado',
          entidade: 'tipo_documento',
          entidadeId: id,
          resumo: `Criou o tipo de documento “${dados.nome}”`,
          depois: { nome: dados.nome, slug: dados.slug },
        });
        return { ok: true, id };
      }

      const atual = await tx.tipoDocumento.findFirst({ where: { id: dados.id }, select: { nome: true } });
      if (!atual) return { ok: false, erro: 'nao-encontrado' };
      if (atual.nome === dados.nome) return { ok: true, id: dados.id };
      await tx.tipoDocumento.update({ where: { id: dados.id }, data: { nome: dados.nome } });
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'tipo_documento.alterado',
        entidade: 'tipo_documento',
        entidadeId: dados.id,
        resumo: `Renomeou o tipo de documento “${atual.nome}” para “${dados.nome}”`,
        antes: { nome: atual.nome },
        depois: { nome: dados.nome },
      });
      return { ok: true, id: dados.id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'nome-em-uso' };
    throw erro;
  }
}

/** Só exclui tipo sem documentos: os documentos não podem ficar sem tipo (nem perder o endereço). */
export async function excluirTipoDeDocumento(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<Resultado<ErroDoTipo>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoTipo>> => {
    const atual = await tx.tipoDocumento.findFirst({
      where: { id },
      select: { nome: true, slug: true, _count: { select: { documentos: true } } },
    });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    if (atual._count.documentos > 0) return { ok: false, erro: 'tipo-em-uso' };
    await tx.tipoDocumento.delete({ where: { id } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'tipo_documento.excluido',
      entidade: 'tipo_documento',
      entidadeId: id,
      resumo: `Excluiu o tipo de documento “${atual.nome}”`,
      antes: { nome: atual.nome, slug: atual.slug },
    });
    return { ok: true, id };
  });
}
