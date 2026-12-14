/**
 * Contrato do órgão com a WWS (Fase 7a): suspensão, avisos formais, bloqueio no prazo e
 * reativação. Quem grava é o Super Admin, e o trabalho do painel que aplica o prazo (com
 * o cliente da plataforma); o painel do órgão só lê e registra o "Estou ciente".
 *
 * Avisos e ciências só aceitam inserção (respaldo do contrato). O texto e os
 * destinatários de cada aviso ficam gravados como saíram; a entrega fica na fila de
 * e-mail (`aviso_email`, pela referência).
 */
import { type AutorDaAlteracao, diferencas, registrarAuditoria } from './auditoria';
import type { Prisma, PrismaClient, StatusContrato, TipoAvisoContrato } from './generated/prisma/client';
import { violouUnicidade } from './gravacao';
import { comOrgao } from './orgao';

export const DIAS_ATE_O_BLOQUEIO = 30;
export const DIAS_ENTRE_LEMBRETES = 10;

/** Quem fica sem acesso ao painel do órgão e à vitrine. */
export interface ContratoParaAcesso {
  status: StatusContrato;
  bloqueioEm: Date | null;
}

/**
 * Sem acesso: bloqueado, encerrado, ou suspenso com o prazo vencido. O último caso vale
 * mesmo que o trabalho do painel ainda não tenha mudado a situação: a regra do contrato
 * não depende de ele estar no ar.
 */
export function acessoBloqueado(contrato: ContratoParaAcesso | null, agora = new Date()): boolean {
  if (!contrato) return false;
  if (contrato.status === 'BLOQUEADO' || contrato.status === 'ENCERRADO') return true;
  return contrato.status === 'SUSPENSO' && contrato.bloqueioEm !== null && contrato.bloqueioEm <= agora;
}

/** Situação do contrato do órgão para o painel (cada requisição confere). */
export async function acessoDoOrgao(orgaoId: string, agora = new Date()): Promise<{ bloqueado: boolean; status: StatusContrato | null }> {
  const contrato = await comOrgao(orgaoId, (tx) =>
    tx.contrato.findFirst({ orderBy: { criadoEm: 'desc' }, select: { status: true, bloqueioEm: true } }),
  );
  return { bloqueado: acessoBloqueado(contrato, agora), status: contrato?.status ?? null };
}

// --- Gravação (Super Admin e o trabalho do prazo) -------------------------------------

const CAMPOS_GRAVADOS = {
  status: true,
  suspensoEm: true,
  bloqueioEm: true,
  gestorNome: true,
  gestorEmail: true,
  fiscalNome: true,
  fiscalEmail: true,
} as const;

export type DadosDaMudancaDoContrato = Partial<{
  status: StatusContrato;
  suspensoEm: Date | null;
  bloqueioEm: Date | null;
  gestorNome: string | null;
  gestorEmail: string | null;
  fiscalNome: string | null;
  fiscalEmail: string | null;
}>;

export interface AvisoNovoDoContrato {
  tipo: TipoAvisoContrato;
  dia: number;
  bloqueioEm: Date | null;
  destinatarios: string[];
  assunto: string;
  texto: string;
  autorNome: string;
  /** Lembretes e bloqueio: um por dia de cada suspensão, mesmo com dois painéis no ar. */
  chaveUnica?: string | null;
}

export interface MudancaDoContrato {
  dados: DadosDaMudancaDoContrato;
  aviso?: AvisoNovoDoContrato;
  /** Sem registro no histórico (lembrete: o próprio aviso é o registro). */
  auditoria?: { acao: string; resumo: string };
}

export type ResultadoDaMudancaDoContrato = 'feita' | 'sem-alteracao' | 'repetida' | 'nao-encontrado';

/**
 * Numa transação: muda o contrato, grava o aviso e o põe na fila de e-mail e registra no
 * histórico do órgão. `repetida`: outro processo já gravou o mesmo lembrete ou bloqueio.
 */
export async function aplicarMudancaDoContrato(
  plataforma: PrismaClient,
  orgaoId: string,
  autor: AutorDaAlteracao,
  mudanca: MudancaDoContrato,
  agora = new Date(),
): Promise<ResultadoDaMudancaDoContrato> {
  try {
    return await plataforma.$transaction(async (tx): Promise<ResultadoDaMudancaDoContrato> => {
      const contrato = await tx.contrato.findFirst({
        where: { orgaoId },
        orderBy: { criadoEm: 'desc' },
        select: { id: true, ...CAMPOS_GRAVADOS },
      });
      if (!contrato) return 'nao-encontrado';
      const { id, ...atual } = contrato;
      const mudancas = diferencas(atual, { ...mudanca.dados });
      if (!mudancas && !mudanca.aviso) return 'sem-alteracao';

      if (mudancas) await tx.contrato.update({ where: { id }, data: mudanca.dados });
      if (mudanca.aviso) {
        const aviso = await tx.avisoContrato.create({
          data: { orgaoId, contratoId: id, ...mudanca.aviso, criadoEm: agora },
          select: { id: true },
        });
        await tx.avisoEmail.create({
          data: { orgaoId, tipo: 'AVISO_DE_CONTRATO', referenciaId: aviso.id, criadoEm: agora, proximaTentativaEm: agora },
        });
      }
      if (mudanca.auditoria) {
        await registrarAuditoria(tx, orgaoId, autor, {
          acao: mudanca.auditoria.acao,
          entidade: 'contrato',
          entidadeId: id,
          resumo: mudanca.auditoria.resumo,
          ...(mudancas ?? {}),
        });
      }
      return 'feita';
    });
  } catch (erro) {
    if (violouUnicidade(erro)) return 'repetida';
    throw erro;
  }
}

/**
 * Quem recebe os avisos: o gestor e o fiscal do contrato e o responsável e os
 * administradores do órgão (sem conta bloqueada), sem repetir endereço.
 */
export async function destinatariosDoContrato(
  plataforma: PrismaClient,
  orgaoId: string,
  contatos: { gestorEmail: string | null; fiscalEmail: string | null },
): Promise<string[]> {
  const membros = await plataforma.member.findMany({
    where: { organizationId: orgaoId, role: { in: ['owner', 'admin'] }, user: { banned: { not: true } } },
    select: { user: { select: { email: true } } },
    orderBy: { createdAt: 'asc' },
  });
  const enderecos = [contatos.gestorEmail, contatos.fiscalEmail, ...membros.map((membro) => membro.user.email)];
  return [...new Set(enderecos.filter((email): email is string => Boolean(email?.trim())).map((email) => email.trim().toLowerCase()))];
}

// --- Leituras -------------------------------------------------------------------------

/** O contrato que vale (o mais recente), para o Super Admin e o trabalho do prazo. */
export async function contratoAtual(plataforma: PrismaClient | Prisma.TransactionClient, orgaoId: string) {
  return plataforma.contrato.findFirst({
    where: { orgaoId },
    orderBy: { criadoEm: 'desc' },
    select: { id: true, ...CAMPOS_GRAVADOS },
  });
}

export type ContratoAtual = NonNullable<Awaited<ReturnType<typeof contratoAtual>>>;

/** Contratos suspensos, com os lembretes e o bloqueio já gravados nesta suspensão. */
export async function contratosSuspensos(plataforma: PrismaClient) {
  const contratos = await plataforma.contrato.findMany({
    where: { status: 'SUSPENSO', suspensoEm: { not: null }, bloqueioEm: { not: null } },
    select: { id: true, orgaoId: true, suspensoEm: true, bloqueioEm: true, gestorEmail: true, fiscalEmail: true },
  });
  const resultado = [];
  for (const contrato of contratos) {
    if (!contrato.suspensoEm || !contrato.bloqueioEm) continue;
    const avisos = await plataforma.avisoContrato.findMany({
      where: { contratoId: contrato.id, criadoEm: { gte: contrato.suspensoEm } },
      select: { tipo: true, dia: true, bloqueioEm: true },
    });
    resultado.push({ ...contrato, suspensoEm: contrato.suspensoEm, bloqueioEm: contrato.bloqueioEm, avisos });
  }
  return resultado;
}

export type ContratoSuspenso = Awaited<ReturnType<typeof contratosSuspensos>>[number];

/** Avisos do contrato para o Super Admin: entrega do e-mail e quem deu ciência. */
export async function avisosDoContrato(plataforma: PrismaClient, orgaoId: string, limite = 30) {
  const avisos = await plataforma.avisoContrato.findMany({
    where: { orgaoId },
    orderBy: { criadoEm: 'desc' },
    take: limite,
    select: {
      id: true,
      tipo: true,
      dia: true,
      bloqueioEm: true,
      destinatarios: true,
      assunto: true,
      autorNome: true,
      criadoEm: true,
      ciencias: { orderBy: { criadoEm: 'asc' }, select: { usuarioNome: true, usuarioEmail: true, criadoEm: true } },
    },
  });
  const entregas = await plataforma.avisoEmail.findMany({
    where: { orgaoId, tipo: 'AVISO_DE_CONTRATO', referenciaId: { in: avisos.map((aviso) => aviso.id) } },
    select: { referenciaId: true, enviadoEm: true, descartadoEm: true, ultimoErro: true, tentativas: true },
  });
  const entregaDe = new Map(entregas.map((entrega) => [entrega.referenciaId, entrega]));
  return avisos.map((aviso) => {
    const entrega = entregaDe.get(aviso.id);
    return {
      ...aviso,
      entrega: entrega
        ? { enviadoEm: entrega.enviadoEm, descartadoEm: entrega.descartadoEm, erro: entrega.ultimoErro, tentativas: entrega.tentativas }
        : null,
    };
  });
}

export type AvisoDoContratoNoSuperAdmin = Awaited<ReturnType<typeof avisosDoContrato>>[number];

/** O aviso para o envio do e-mail (o painel lê com o RLS do órgão). */
export async function avisoDoContratoParaEnvio(orgaoId: string, avisoId: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.avisoContrato.findFirst({ where: { id: avisoId }, select: { destinatarios: true, assunto: true, texto: true } }),
  );
}

export type AvisoDoContratoParaEnvio = NonNullable<Awaited<ReturnType<typeof avisoDoContratoParaEnvio>>>;

// --- Painel do órgão: faixa e "Estou ciente" ------------------------------------------

export interface FaixaDoContrato {
  suspensoEm: Date;
  bloqueioEm: Date;
  /** O último aviso desta suspensão: é dele a ciência pedida. */
  aviso: { id: string; tipo: TipoAvisoContrato; criadoEm: Date } | null;
  /** Quando esta pessoa deu ciência do último aviso. */
  cienteEm: Date | null;
}

/** A faixa da suspensão (só com o contrato suspenso e o prazo ainda correndo). */
export async function faixaDoContrato(orgaoId: string, usuarioId: string, agora = new Date()): Promise<FaixaDoContrato | null> {
  return comOrgao(orgaoId, async (tx) => {
    const contrato = await tx.contrato.findFirst({
      orderBy: { criadoEm: 'desc' },
      select: { id: true, status: true, suspensoEm: true, bloqueioEm: true },
    });
    if (contrato?.status !== 'SUSPENSO' || !contrato.suspensoEm || !contrato.bloqueioEm || contrato.bloqueioEm <= agora) return null;
    const aviso = await tx.avisoContrato.findFirst({
      where: { contratoId: contrato.id, criadoEm: { gte: contrato.suspensoEm } },
      orderBy: { criadoEm: 'desc' },
      select: { id: true, tipo: true, criadoEm: true },
    });
    const ciencia = aviso
      ? await tx.cienciaAvisoContrato.findUnique({
          where: { avisoId_usuarioId: { avisoId: aviso.id, usuarioId } },
          select: { criadoEm: true },
        })
      : null;
    return { suspensoEm: contrato.suspensoEm, bloqueioEm: contrato.bloqueioEm, aviso, cienteEm: ciencia?.criadoEm ?? null };
  });
}

/** "Estou ciente" de um aviso do próprio órgão (repetir não grava de novo). */
export async function registrarCiencia(
  orgaoId: string,
  usuario: { id: string; nome: string; email: string },
  avisoId: string,
  agora = new Date(),
): Promise<'registrada' | 'nao-encontrado'> {
  return comOrgao(orgaoId, async (tx) => {
    // De outro órgão, o RLS esconde e a busca volta vazia.
    const aviso = await tx.avisoContrato.findFirst({ where: { id: avisoId }, select: { id: true } });
    if (!aviso) return 'nao-encontrado';
    const ja = await tx.cienciaAvisoContrato.findUnique({ where: { avisoId_usuarioId: { avisoId, usuarioId: usuario.id } }, select: { id: true } });
    if (!ja) {
      await tx.cienciaAvisoContrato.create({
        data: { orgaoId, avisoId, usuarioId: usuario.id, usuarioNome: usuario.nome, usuarioEmail: usuario.email, criadoEm: agora },
      });
    }
    return 'registrada';
  });
}

/** Autor dos lembretes e do bloqueio no prazo, que não têm uma pessoa por trás. */
export const AUTOR_DO_PRAZO: AutorDaAlteracao = { usuarioId: 'sistema', nome: 'Sistema (prazo do contrato)', email: '', ip: null };
