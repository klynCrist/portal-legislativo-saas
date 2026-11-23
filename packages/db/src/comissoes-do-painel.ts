/**
 * Comissões e seus membros no Painel do Órgão. Toda gravação roda em `comOrgao` (o
 * RLS só deixa mexer no próprio órgão), confere as referências (comissão e vereador
 * do mesmo órgão) e registra a auditoria na mesma transação.
 */
import { type AutorDaAlteracao, diferencas, paraJson, registrarAuditoria } from './auditoria';
import type { FuncaoComissao } from './generated/prisma/client';
import { type Resultado, violouUnicidade } from './gravacao';
import { comOrgao, type TransacaoDoOrgao } from './orgao';
import { FUNCAO_NA_COMISSAO } from './rotulos';

export interface DadosDaComissao {
  nome: string;
  descricao: string | null;
  /** Inativa: sai do portal (comissão temporária encerrada, por exemplo). */
  ativa: boolean;
  /** Posição na lista do portal (a menor aparece primeiro; empate, ordem alfabética). */
  ordem: number;
}

export type ErroDaComissao = 'nome-em-uso' | 'nao-encontrada';

const CAMPOS_DA_COMISSAO = { nome: true, descricao: true, ativa: true, ordem: true } as const;

/** Nome repetido (sem diferença de maiúsculas) confunde o cidadão: uma comissão por nome. */
async function nomeEmUso(tx: TransacaoDoOrgao, nome: string, id: string | null): Promise<boolean> {
  const repetida = await tx.comissao.findFirst({
    where: { nome: { equals: nome, mode: 'insensitive' }, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  return repetida !== null;
}

/**
 * Cria a comissão. O `slug` (identificador na página de comissões do portal) sai do
 * nome e não muda depois, nem se ela for renomeada.
 */
export async function criarComissao(
  orgaoId: string,
  autor: AutorDaAlteracao,
  dados: DadosDaComissao & { slug: string },
): Promise<Resultado<ErroDaComissao>> {
  try {
    return await comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDaComissao>> => {
      if (await nomeEmUso(tx, dados.nome, null)) return { ok: false, erro: 'nome-em-uso' };
      if (await tx.comissao.findFirst({ where: { slug: dados.slug }, select: { id: true } })) return { ok: false, erro: 'nome-em-uso' };
      const { id } = await tx.comissao.create({ data: { orgaoId, ...dados }, select: { id: true } });
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'comissao.criada',
        entidade: 'comissao',
        entidadeId: id,
        resumo: `Criou a comissão “${dados.nome}”`,
        depois: paraJson(dados),
      });
      return { ok: true, id };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'nome-em-uso' };
    throw erro;
  }
}

export async function atualizarComissao(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  dados: DadosDaComissao,
): Promise<Resultado<ErroDaComissao>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDaComissao>> => {
    const atual = await tx.comissao.findFirst({ where: { id }, select: CAMPOS_DA_COMISSAO });
    if (!atual) return { ok: false, erro: 'nao-encontrada' };
    if (await nomeEmUso(tx, dados.nome, id)) return { ok: false, erro: 'nome-em-uso' };
    const mudancas = diferencas(atual, { ...dados });
    if (!mudancas) return { ok: true, id };

    await tx.comissao.update({ where: { id }, data: dados });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'comissao.alterada',
      entidade: 'comissao',
      entidadeId: id,
      resumo: `Alterou a comissão “${dados.nome}”`,
      ...mudancas,
    });
    return { ok: true, id };
  });
}

/** Exclui a comissão com os membros (cascata); tudo fica na auditoria. */
export async function excluirComissao(orgaoId: string, autor: AutorDaAlteracao, id: string): Promise<Resultado<ErroDaComissao>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDaComissao>> => {
    const atual = await tx.comissao.findFirst({
      where: { id },
      include: { membros: { select: { vereadorId: true, funcao: true, ordem: true, vereador: { select: { nome: true } } } } },
    });
    if (!atual) return { ok: false, erro: 'nao-encontrada' };
    await tx.comissao.delete({ where: { id } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'comissao.excluida',
      entidade: 'comissao',
      entidadeId: id,
      resumo: `Excluiu a comissão “${atual.nome}”`,
      antes: paraJson(atual),
    });
    return { ok: true, id };
  });
}

/** Todas as comissões do órgão (inclusive as inativas), na ordem do portal. */
export async function listarComissoesDoPainel(orgaoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.comissao.findMany({
      orderBy: [{ ativa: 'desc' }, { ordem: 'asc' }, { nome: 'asc' }],
      select: { id: true, nome: true, ativa: true, _count: { select: { membros: true } } },
    }),
  );
}

export async function obterComissaoDoPainel(orgaoId: string, id: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.comissao.findFirst({
      where: { id },
      select: {
        id: true,
        slug: true,
        ...CAMPOS_DA_COMISSAO,
        membros: {
          orderBy: [{ funcao: 'asc' }, { ordem: 'asc' }, { vereador: { nome: 'asc' } }],
          select: { funcao: true, vereador: { select: { id: true, nome: true, partido: true, ativo: true } } },
        },
      },
    }),
  );
}

// --- Membros ------------------------------------------------------------------

export type ErroDoMembro = 'comissao-inexistente' | 'vereador-inexistente' | 'fora-do-mandato' | 'ja-na-comissao' | 'nao-encontrado';

/** "presidente", "relator(a)": no meio da frase do histórico. */
function funcaoNaFrase(funcao: FuncaoComissao): string {
  return FUNCAO_NA_COMISSAO[funcao].toLowerCase();
}

export async function incluirNaComissao(
  orgaoId: string,
  autor: AutorDaAlteracao,
  comissaoId: string,
  vereadorId: string,
  funcao: FuncaoComissao,
): Promise<Resultado<ErroDoMembro>> {
  try {
    return await comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoMembro>> => {
      // Comissão e vereador de outro órgão: o RLS esconde e as buscas voltam vazias.
      const comissao = await tx.comissao.findFirst({ where: { id: comissaoId }, select: { nome: true } });
      if (!comissao) return { ok: false, erro: 'comissao-inexistente' };
      const vereador = await tx.vereador.findFirst({ where: { id: vereadorId }, select: { nome: true, ativo: true } });
      if (!vereador) return { ok: false, erro: 'vereador-inexistente' };
      if (!vereador.ativo) return { ok: false, erro: 'fora-do-mandato' };
      if (await tx.membroComissao.findFirst({ where: { comissaoId, vereadorId }, select: { funcao: true } })) {
        return { ok: false, erro: 'ja-na-comissao' };
      }
      await tx.membroComissao.create({ data: { orgaoId, comissaoId, vereadorId, funcao } });
      await registrarAuditoria(tx, orgaoId, autor, {
        acao: 'membro_comissao.incluido',
        entidade: 'comissao',
        entidadeId: comissaoId,
        resumo: `Incluiu “${vereador.nome}” na comissão “${comissao.nome}” como ${funcaoNaFrase(funcao)}`,
        depois: { vereadorId, vereador: vereador.nome, funcao },
      });
      return { ok: true, id: comissaoId };
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return { ok: false, erro: 'ja-na-comissao' };
    throw erro;
  }
}

export async function alterarFuncaoNaComissao(
  orgaoId: string,
  autor: AutorDaAlteracao,
  comissaoId: string,
  vereadorId: string,
  funcao: FuncaoComissao,
): Promise<Resultado<ErroDoMembro>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoMembro>> => {
    const atual = await tx.membroComissao.findFirst({
      where: { comissaoId, vereadorId },
      select: { funcao: true, comissao: { select: { nome: true } }, vereador: { select: { nome: true } } },
    });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    if (atual.funcao === funcao) return { ok: true, id: comissaoId };

    await tx.membroComissao.update({ where: { comissaoId_vereadorId: { comissaoId, vereadorId } }, data: { funcao } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'membro_comissao.alterado',
      entidade: 'comissao',
      entidadeId: comissaoId,
      resumo: `Mudou a função de “${atual.vereador.nome}” na comissão “${atual.comissao.nome}” para ${funcaoNaFrase(funcao)}`,
      antes: { vereadorId, funcao: atual.funcao },
      depois: { vereadorId, funcao },
    });
    return { ok: true, id: comissaoId };
  });
}

export async function tirarDaComissao(
  orgaoId: string,
  autor: AutorDaAlteracao,
  comissaoId: string,
  vereadorId: string,
): Promise<Resultado<ErroDoMembro>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDoMembro>> => {
    const atual = await tx.membroComissao.findFirst({
      where: { comissaoId, vereadorId },
      select: { funcao: true, ordem: true, comissao: { select: { nome: true } }, vereador: { select: { nome: true } } },
    });
    if (!atual) return { ok: false, erro: 'nao-encontrado' };
    await tx.membroComissao.delete({ where: { comissaoId_vereadorId: { comissaoId, vereadorId } } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'membro_comissao.removido',
      entidade: 'comissao',
      entidadeId: comissaoId,
      resumo: `Tirou “${atual.vereador.nome}” da comissão “${atual.comissao.nome}”`,
      antes: { vereadorId, vereador: atual.vereador.nome, funcao: atual.funcao, ordem: atual.ordem },
    });
    return { ok: true, id: comissaoId };
  });
}
