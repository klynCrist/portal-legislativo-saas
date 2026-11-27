/**
 * Ouvidoria no Painel do Órgão: caixa de entrada, prazos e atendimento. O painel lê
 * as manifestações do órgão e só altera as colunas do atendimento (situação, prazo,
 * responsável, resposta): o que o cidadão escreveu não muda. Cada passo vai para a
 * auditoria, sem dados pessoais.
 */
import { formatarProtocolo, somarDias } from './atendimento';
import { type AutorDaAlteracao, registrarAuditoria } from './auditoria';
import { enfileirarAviso } from './fila-de-avisos';
import type { Prisma, SituacaoManifestacao, TipoDeAviso, TipoManifestacao } from './generated/prisma/client';
import type { Resultado } from './gravacao';
import { CANAL_DA_OUVIDORIA, PRAZO_DA_OUVIDORIA_DIAS } from './ouvidoria';
import { comOrgao } from './orgao';

export const SITUACOES_EM_ABERTO: SituacaoManifestacao[] = ['RECEBIDA', 'EM_ANALISE'];
/** "Vence em breve": prazo nos próximos 5 dias. */
export const DIAS_DE_ALERTA = 5;

export const MANIFESTACOES_POR_PAGINA = 20;

export type SituacaoNaCaixa = 'abertas' | 'respondidas' | 'arquivadas' | 'todas';
export type PrazoNaCaixa = 'vencidas' | 'vencendo';

export interface FiltrosDaOuvidoria {
  situacao: SituacaoNaCaixa;
  tipo?: TipoManifestacao | null;
  /** Só faz sentido nas em aberto. */
  prazo?: PrazoNaCaixa | null;
  /** Protocolo (ou só o número) ou trecho do assunto. */
  busca?: string | null;
}

function ondeEstaNaSituacao(situacao: SituacaoNaCaixa): Prisma.ManifestacaoWhereInput {
  switch (situacao) {
    case 'abertas':
      return { situacao: { in: SITUACOES_EM_ABERTO } };
    case 'respondidas':
      return { situacao: 'RESPONDIDA' };
    case 'arquivadas':
      return { situacao: 'ARQUIVADA' };
    case 'todas':
      return {};
  }
}

function ondeEstaNoPrazo(prazo: PrazoNaCaixa, hoje: Date): Prisma.ManifestacaoWhereInput {
  return prazo === 'vencidas'
    ? { situacao: { in: SITUACOES_EM_ABERTO }, prazo: { lt: hoje } }
    : { situacao: { in: SITUACOES_EM_ABERTO }, prazo: { gte: hoje, lte: somarDias(hoje, DIAS_DE_ALERTA) } };
}

/** "OUV-2026-000042", "2026-42" ou só "42" acham pelo protocolo; o resto busca no assunto. */
function ondeEstaNaBusca(busca: string): Prisma.ManifestacaoWhereInput {
  const protocolo = /^(?:OUV-?)?(\d{4})-(\d{1,6})$/i.exec(busca.replace(/\s+/g, ''));
  if (protocolo) return { ano: Number(protocolo[1]), numero: Number(protocolo[2]) };
  if (/^\d{1,6}$/.test(busca)) return { numero: Number(busca) };
  return { assunto: { contains: busca, mode: 'insensitive' } };
}

/**
 * Manifestações do órgão. Em aberto, as de prazo mais curto primeiro (o que vence
 * antes aparece antes); nas outras, as mais recentes. `hoje` é a data no fuso do órgão.
 */
export async function listarManifestacoes(
  orgaoId: string,
  filtros: FiltrosDaOuvidoria,
  hoje: Date,
  pagina = 1,
  porPagina = MANIFESTACOES_POR_PAGINA,
) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  const condicoes: Prisma.ManifestacaoWhereInput[] = [ondeEstaNaSituacao(filtros.situacao)];
  if (filtros.tipo) condicoes.push({ tipo: filtros.tipo });
  if (filtros.prazo) condicoes.push(ondeEstaNoPrazo(filtros.prazo, hoje));
  if (filtros.busca) condicoes.push(ondeEstaNaBusca(filtros.busca));
  const where: Prisma.ManifestacaoWhereInput = { AND: condicoes };
  const orderBy: Prisma.ManifestacaoOrderByWithRelationInput[] =
    filtros.situacao === 'abertas' ? [{ prazo: 'asc' }, { recebidaEm: 'asc' }] : [{ recebidaEm: 'desc' }];

  return comOrgao(orgaoId, async (tx) => {
    const total = await tx.manifestacao.count({ where });
    const itens = await tx.manifestacao.findMany({
      where,
      orderBy: [...orderBy, { id: 'asc' }],
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: {
        id: true,
        ano: true,
        numero: true,
        tipo: true,
        situacao: true,
        assunto: true,
        anonima: true,
        recebidaEm: true,
        prazo: true,
        prorrogadaEm: true,
        responsavelNome: true,
      },
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}

/** Tudo o que o atendimento precisa (a chave não: só o cidadão tem). */
export async function obterManifestacao(orgaoId: string, id: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.manifestacao.findFirst({
      where: { id },
      select: {
        id: true,
        ano: true,
        numero: true,
        tipo: true,
        situacao: true,
        anonima: true,
        nome: true,
        email: true,
        telefone: true,
        assunto: true,
        mensagem: true,
        recebidaEm: true,
        prazo: true,
        prorrogadaEm: true,
        justificativaProrrogacao: true,
        responsavelNome: true,
        resposta: true,
        concluidaEm: true,
      },
    }),
  );
}

/** Para a página inicial do painel. */
export async function resumoDaOuvidoria(orgaoId: string, hoje: Date): Promise<{ abertas: number; vencendo: number; vencidas: number }> {
  return comOrgao(orgaoId, async (tx) => ({
    abertas: await tx.manifestacao.count({ where: ondeEstaNaSituacao('abertas') }),
    vencendo: await tx.manifestacao.count({ where: ondeEstaNoPrazo('vencendo', hoje) }),
    vencidas: await tx.manifestacao.count({ where: ondeEstaNoPrazo('vencidas', hoje) }),
  }));
}

// --- Atendimento ----------------------------------------------------------------

export type ErroDaOuvidoria = 'nao-encontrada' | 'ja-concluida' | 'ja-em-analise' | 'ja-prorrogada';

const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

/**
 * Muda o atendimento só se a manifestação ainda estiver na situação esperada: o
 * `updateMany` com a situação no filtro evita que duas pessoas respondam a mesma ao
 * mesmo tempo (a segunda recebe "já concluída"). Com `aviso`, enfileira o e-mail ao
 * cidadão na mesma transação, se ele deu e-mail.
 */
async function avancar(
  orgaoId: string,
  autor: AutorDaAlteracao,
  id: string,
  de: SituacaoManifestacao[],
  mudanca: (atual: { prazo: Date; prorrogadaEm: Date | null }) => Prisma.ManifestacaoUpdateManyMutationInput | ErroDaOuvidoria,
  registro: (protocolo: string, depois: Prisma.ManifestacaoUpdateManyMutationInput) => { acao: string; resumo: string },
  aviso?: TipoDeAviso,
): Promise<Resultado<ErroDaOuvidoria>> {
  return comOrgao(orgaoId, async (tx): Promise<Resultado<ErroDaOuvidoria>> => {
    const atual = await tx.manifestacao.findFirst({
      where: { id },
      select: { ano: true, numero: true, situacao: true, prazo: true, prorrogadaEm: true, email: true },
    });
    if (!atual) return { ok: false, erro: 'nao-encontrada' };
    if (!de.includes(atual.situacao)) {
      return { ok: false, erro: SITUACOES_EM_ABERTO.includes(atual.situacao) ? 'ja-em-analise' : 'ja-concluida' };
    }
    const dados = mudanca(atual);
    if (typeof dados === 'string') return { ok: false, erro: dados };

    const { count } = await tx.manifestacao.updateMany({ where: { id, situacao: { in: de } }, data: dados });
    if (count === 0) return { ok: false, erro: 'ja-concluida' };

    const { acao, resumo } = registro(formatarProtocolo(atual.ano, atual.numero, CANAL_DA_OUVIDORIA), dados);
    await registrarAuditoria(tx, orgaoId, autor, {
      acao,
      entidade: 'manifestacao',
      entidadeId: id,
      resumo,
      // Sem nome, e-mail nem texto do cidadão: o histórico registra o atendimento.
      antes: { situacao: atual.situacao, prazo: atual.prazo.toISOString().slice(0, 10) },
      depois: {
        situacao: (dados.situacao as string | undefined) ?? atual.situacao,
        ...(dados.prazo instanceof Date ? { prazo: dados.prazo.toISOString().slice(0, 10) } : {}),
        ...(typeof dados.justificativaProrrogacao === 'string' ? { justificativa: dados.justificativaProrrogacao } : {}),
      },
    });
    if (aviso && atual.email) await enfileirarAviso(tx, orgaoId, aviso, id);
    return { ok: true, id };
  });
}

/** Quem começa a análise passa a ser o responsável. */
export async function iniciarAnalise(orgaoId: string, autor: AutorDaAlteracao, id: string) {
  return avancar(
    orgaoId,
    autor,
    id,
    ['RECEBIDA'],
    () => ({ situacao: 'EM_ANALISE', responsavelId: autor.usuarioId, responsavelNome: autor.nome }),
    (protocolo) => ({ acao: 'manifestacao.em_analise', resumo: `Iniciou a análise da manifestação ${protocolo}` }),
  );
}

/** Uma vez só, por mais 30 dias, com a justificativa que o cidadão vai ler na consulta. */
export async function prorrogarPrazo(orgaoId: string, autor: AutorDaAlteracao, id: string, justificativa: string) {
  return avancar(
    orgaoId,
    autor,
    id,
    SITUACOES_EM_ABERTO,
    (atual) =>
      atual.prorrogadaEm
        ? 'ja-prorrogada'
        : {
            prazo: somarDias(atual.prazo, PRAZO_DA_OUVIDORIA_DIAS),
            prorrogadaEm: new Date(),
            justificativaProrrogacao: justificativa,
          },
    (protocolo, dados) => ({
      acao: 'manifestacao.prorrogada',
      resumo: `Prorrogou o prazo da manifestação ${protocolo} para ${DATA.format(dados.prazo as Date)}`,
    }),
    'MANIFESTACAO_PRORROGADA',
  );
}

export async function responderManifestacao(orgaoId: string, autor: AutorDaAlteracao, id: string, resposta: string) {
  return avancar(
    orgaoId,
    autor,
    id,
    SITUACOES_EM_ABERTO,
    () => ({
      situacao: 'RESPONDIDA',
      resposta,
      concluidaEm: new Date(),
      responsavelId: autor.usuarioId,
      responsavelNome: autor.nome,
    }),
    (protocolo) => ({ acao: 'manifestacao.respondida', resumo: `Respondeu a manifestação ${protocolo}` }),
    'MANIFESTACAO_CONCLUIDA',
  );
}

/** Encerra sem resposta de mérito (duplicada, sem elementos...). O motivo aparece para o cidadão. */
export async function arquivarManifestacao(orgaoId: string, autor: AutorDaAlteracao, id: string, motivo: string) {
  return avancar(
    orgaoId,
    autor,
    id,
    SITUACOES_EM_ABERTO,
    () => ({
      situacao: 'ARQUIVADA',
      resposta: motivo,
      concluidaEm: new Date(),
      responsavelId: autor.usuarioId,
      responsavelNome: autor.nome,
    }),
    (protocolo) => ({ acao: 'manifestacao.arquivada', resumo: `Arquivou a manifestação ${protocolo}` }),
    'MANIFESTACAO_CONCLUIDA',
  );
}
