/**
 * Vereadores e Mesa Diretora no Painel do Órgão. Toda gravação roda em `comOrgao` (o
 * RLS só deixa mexer no próprio órgão), confere as referências (foto e vereador do
 * mesmo órgão) e registra a auditoria na mesma transação.
 */
import { arquivoDoOrgao, RESUMO_DA_IMAGEM } from './arquivos';
import { type AutorDaAlteracao, diferencas, paraJson, registrarAuditoria, textoRicoLimpo } from './auditoria';
import type { Prisma } from './generated/prisma/client';
import { type Resultado, violouUnicidade } from './gravacao';
import { comOrgao, type TransacaoDoOrgao } from './orgao';

// --- Vereadores ---------------------------------------------------------------

export interface DadosDoVereador {
  /** Nome parlamentar. */
  nome: string;
  /** Endereço da página no portal: /vereadores/{slug}. */
  slug: string;
  partido: string | null;
  /** Parágrafos separados por linha em branco. */
  biografia: string | null;
  email: string | null;
  telefone: string | null;
  gabinete: string | null;
  /** Foto enviada pelo painel (do mesmo órgão). */
  fotoArquivoId: string | null;
  /**
   * Só `null`: apaga a foto do conteúdo migrado (endereço externo) quando a pessoa
   * envia outra ou remove a foto. Ausente, a foto migrada fica como está.
   */
  fotoUrl?: null;
  /** Em exercício: aparece no portal. Fora do mandato: fica só no painel. */
  ativo: boolean;
  ordem: number;
}

export type ErroDoVereador = 'slug-em-uso' | 'foto-inexistente' | 'nao-encontrado';

const CAMPOS_DO_VEREADOR = {
  nome: true,
  slug: true,
  partido: true,
  biografia: true,
  email: true,
  telefone: true,
  gabinete: true,
  fotoArquivoId: true,
  fotoUrl: true,
  ativo: true,
  ordem: true,
} as const;

/** A foto tem de ser uma imagem do órgão (o RLS esconde as dos outros) e o endereço, livre. */
async function conferirVereador(tx: TransacaoDoOrgao, dados: DadosDoVereador, id: string | null): Promise<ErroDoVereador | null> {
  if (dados.fotoArquivoId && !(await arquivoDoOrgao(tx, dados.fotoArquivoId, 'imagem'))) return 'foto-inexistente';
  const repetido = await tx.vereador.findFirst({
    where: { slug: dados.slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  return repetido ? 'slug-em-uso' : null;
}

/** O vereador com a biografia (texto rico) limpa (o painel já manda limpa; o banco garante). */
function vereadorLimpo(dados: DadosDoVereador): DadosDoVereador {
  return { ...dados, biografia: textoRicoLimpo(dados.biografia) };
}

export async function criarVereador(orgaoId: string, autor: AutorDaAlteracao, entrada: DadosDoVereador): Promise<Resultado<ErroDoVereador>> {
  const dados = vereadorLimpo(entrada);
  try {
    return await comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoVereador>> => {
      const erro = await conferirVereador(tx, dados, null);
      if (erro) return { ok: false, erro };
      const { id } = await tx.vereador.create({ data: { orgaoId, ...dados }, select: { id: true } });
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'vereador.criado',
        entidade: 'vereador',
        entidadeId: id,
        resumo: `Cadastrou “${dados.nome}” em Vereadores`,
        depois: paraJson(dados),
      });
      return { ok: true, id };
    });
  } catch (erro) {
    // Duas pessoas salvando o mesmo endereço ao mesmo tempo: o índice único pega.
    if (violouUnicidade(erro)) return { ok: false, erro: 'slug-em-uso' };
    throw erro;
  }
}

export async function atualizarVereador(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  entrada: DadosDoVereador,
): Promise<Resultado<ErroDoVereador>> {
  const dados = vereadorLimpo(entrada);
  try {
    return await comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoVereador>> => {
      const atual = await tx.vereador.findFirst({ where: { id }, select: CAMPOS_DO_VEREADOR });
      if (!atual) return { ok: false, erro: 'nao-encontrado' };
      const erro = await conferirVereador(tx, dados, id);
      if (erro) return { ok: false, erro };

      // `fotoUrl` ausente não entra na comparação (paraJson descarta o que é undefined).
      const mudancas = diferencas({ ...atual, biografia: textoRicoLimpo(atual.biografia) }, { ...dados });
      if (!mudancas) return { ok: true, id };

      await tx.vereador.update({ where: { id }, data: dados });
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'vereador.alterado',
        entidade: 'vereador',
        entidadeId: id,
        resumo: `Alterou “${dados.nome}” em Vereadores`,
        ...mudancas,
      });
      return { ok: true, id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'slug-em-uso' };
    throw erro;
  }
}

function plural(total: number, singular: string, varios: string): string {
  return `${total} ${total === 1 ? singular : varios}`;
}

/**
 * Exclui o vereador; o cargo na Mesa e as participações em comissões saem junto
 * (chave estrangeira em cascata). Tudo fica na auditoria, para refazer se foi engano.
 */
export async function excluirVereador(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<Resultado<ErroDoVereador>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoVereador>> => {
    const atual = await tx.vereador.findFirst({
      where: { id },
      include: {
        cargoNaMesa: { select: { cargo: true, mandato: true, ordem: true } },
        comissoes: { select: { funcao: true, ordem: true, comissao: { select: { id: true, nome: true } } } },
      },
    });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    await tx.vereador.delete({ where: { id } });

    const saiuTambem = [
      ...(atual.cargoNaMesa ? ['da Mesa Diretora'] : []),
      ...(atual.comissoes.length > 0 ? [`de ${plural(atual.comissoes.length, 'comissão', 'comissões')}`] : []),
    ];
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'vereador.excluido',
      entidade: 'vereador',
      entidadeId: id,
      resumo: `Excluiu “${atual.nome}” de Vereadores${saiuTambem.length ? ` (saiu também ${saiuTambem.join(' e ')})` : ''}`,
      antes: paraJson(atual),
    });
    return { ok: true, id };
  });
}

export const VEREADORES_DO_PAINEL_POR_PAGINA = 30;

/** Em exercício: aparece no portal. Fora do mandato: só no painel. */
export type SituacaoDoVereador = 'em-exercicio' | 'fora-do-mandato' | 'todos';

export interface FiltrosDosVereadores {
  situacao: SituacaoDoVereador;
  /** Trecho do nome ou do partido. */
  busca?: string | null;
}

/** Vereadores do órgão (inclusive os fora do mandato), na ordem da vitrine. */
export async function listarVereadoresDoPainel(
  orgaoId: string,
  filtros: FiltrosDosVereadores,
  pagina = 1,
  porPagina = VEREADORES_DO_PAINEL_POR_PAGINA,
) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  const condicoes: Prisma.VereadorWhereInput[] = [];
  if (filtros.situacao !== 'todos') condicoes.push({ ativo: filtros.situacao === 'em-exercicio' });
  if (filtros.busca) {
    condicoes.push({
      OR: [
        { nome: { contains: filtros.busca, mode: 'insensitive' } },
        { partido: { contains: filtros.busca, mode: 'insensitive' } },
      ],
    });
  }
  const where: Prisma.VereadorWhereInput = { AND: condicoes };

  return comOrgao(orgaoId, async (tx) => {
    const total = await tx.vereador.count({ where });
    const itens = await tx.vereador.findMany({
      where,
      orderBy: [{ ativo: 'desc' }, { ordem: 'asc' }, { nome: 'asc' }, { id: 'asc' }],
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: {
        id: true,
        nome: true,
        partido: true,
        ativo: true,
        cargoNaMesa: { select: { cargo: true } },
        _count: { select: { comissoes: true } },
      },
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}

export async function obterVereadorDoPainel(orgaoId: string, id: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.vereador.findFirst({
      where: { id },
      select: {
        id: true,
        ...CAMPOS_DO_VEREADOR,
        fotoArquivo: { select: { id: true, ...RESUMO_DA_IMAGEM } },
        cargoNaMesa: { select: { cargo: true, mandato: true } },
        comissoes: {
          orderBy: { comissao: { nome: 'asc' } },
          select: { funcao: true, comissao: { select: { id: true, nome: true, ativa: true } } },
        },
      },
    }),
  );
}

/** Para escolher o vereador na Mesa e nas comissões: os em exercício primeiro. */
export async function listarVereadoresParaEscolha(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.vereador.findMany({
      orderBy: [{ ativo: 'desc' }, { nome: 'asc' }],
      select: { id: true, nome: true, partido: true, ativo: true },
    }),
  );
}

/** Para a página inicial do painel. */
export async function resumoDosVereadores(orgaoId: string): Promise<{ emExercicio: number; naMesa: number; comissoes: number }> {
  return comOrgao(orgaoId, async (tx) => ({
    emExercicio: await tx.vereador.count({ where: { ativo: true } }),
    naMesa: await tx.membroMesaDiretora.count({ where: { vereador: { ativo: true } } }),
    comissoes: await tx.comissao.count({ where: { ativa: true } }),
  }));
}

// --- Mesa Diretora -------------------------------------------------------------

export interface DadosDoCargoNaMesa {
  /** Texto livre (cada regimento tem a sua composição), ex.: "Presidente", "1º Secretário". */
  cargo: string;
  /** Ex.: "Biênio 2025–2026". */
  mandato: string | null;
  /** Posição na lista do portal (a menor aparece primeiro). */
  ordem: number;
}

export type ErroDaMesa = 'vereador-inexistente' | 'fora-do-mandato' | 'ja-na-mesa' | 'nao-encontrado';

export async function incluirNaMesa(
  orgaoId: string,
  autor: AutorDaAlteracao,
  vereadorId: string,
  dados: DadosDoCargoNaMesa,
): Promise<Resultado<ErroDaMesa>> {
  try {
    return await comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDaMesa>> => {
      // De outro órgão, o RLS esconde e a busca volta vazia.
      const vereador = await tx.vereador.findFirst({ where: { id: vereadorId }, select: { nome: true, ativo: true } });
      if (!vereador) return { ok: false, erro: 'vereador-inexistente' };
      if (!vereador.ativo) return { ok: false, erro: 'fora-do-mandato' };
      if (await tx.membroMesaDiretora.findFirst({ where: { vereadorId }, select: { id: true } })) {
        return { ok: false, erro: 'ja-na-mesa' };
      }
      const { id } = await tx.membroMesaDiretora.create({ data: { orgaoId, vereadorId, ...dados }, select: { id: true } });
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'mesa_diretora.incluido',
        entidade: 'mesa_diretora',
        entidadeId: id,
        resumo: `Incluiu “${vereador.nome}” na Mesa Diretora como ${dados.cargo}`,
        depois: paraJson({ vereadorId, vereador: vereador.nome, ...dados }),
      });
      return { ok: true, id };
    });
  } catch (erro) {
    // Um cargo por vereador (índice único em vereador_id).
    if (violouUnicidade(erro)) return { ok: false, erro: 'ja-na-mesa' };
    throw erro;
  }
}

export async function alterarCargoNaMesa(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  dados: DadosDoCargoNaMesa,
): Promise<Resultado<ErroDaMesa>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDaMesa>> => {
    const atual = await tx.membroMesaDiretora.findFirst({
      where: { id },
      select: { cargo: true, mandato: true, ordem: true, vereador: { select: { nome: true } } },
    });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    const mudancas = diferencas({ cargo: atual.cargo, mandato: atual.mandato, ordem: atual.ordem }, { ...dados });
    if (!mudancas) return { ok: true, id };

    await tx.membroMesaDiretora.update({ where: { id }, data: dados });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'mesa_diretora.alterado',
      entidade: 'mesa_diretora',
      entidadeId: id,
      resumo: `Alterou “${atual.vereador.nome}” na Mesa Diretora (${dados.cargo})`,
      ...mudancas,
    });
    return { ok: true, id };
  });
}

export async function tirarDaMesa(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<Resultado<ErroDaMesa>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDaMesa>> => {
    const atual = await tx.membroMesaDiretora.findFirst({ where: { id }, include: { vereador: { select: { nome: true } } } });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    await tx.membroMesaDiretora.delete({ where: { id } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'mesa_diretora.removido',
      entidade: 'mesa_diretora',
      entidadeId: id,
      resumo: `Tirou “${atual.vereador.nome}” da Mesa Diretora (${atual.cargo})`,
      antes: paraJson(atual),
    });
    return { ok: true, id };
  });
}

/** Composição da Mesa no painel, na ordem do portal (inclusive quem saiu do mandato, para tirar). */
export async function listarMesaDoPainel(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.membroMesaDiretora.findMany({
      orderBy: [{ ordem: 'asc' }, { cargo: 'asc' }],
      select: {
        id: true,
        cargo: true,
        mandato: true,
        ordem: true,
        vereador: { select: { id: true, nome: true, partido: true, ativo: true } },
      },
    }),
  );
}
