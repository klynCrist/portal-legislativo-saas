/**
 * Envio dos avisos por e-mail (Fase 5c), usado só pelo painel (`apps/painel/lib/avisos`).
 * A fila (`fila-de-avisos.ts`) guarda o tipo, a referência (manifestação ou pedido) e,
 * no aviso de recebimento, a chave de consulta, apagada depois do envio. Destinatários
 * e texto saem do registro na hora do envio: a fila não copia nome, e-mail nem o que o
 * cidadão escreveu. Tudo órgão por órgão, dentro de `comOrgao` (RLS).
 */
import { formatarProtocolo, somarDias } from './atendimento';
import { obterPrisma } from './cliente';
import { CANAL_DO_ESIC } from './esic';
import { SITUACOES_DO_PEDIDO_EM_ABERTO } from './esic-do-painel';
import { instanteEmUtc } from './fila-de-avisos';
import type { TipoDeAviso } from './generated/prisma/client';
import { CANAL_DA_LGPD } from './lgpd';
import { SITUACOES_DA_SOLICITACAO_EM_ABERTO } from './lgpd-do-painel';
import { comOrgao } from './orgao';
import { CANAL_DA_OUVIDORIA } from './ouvidoria';
import { DIAS_DE_ALERTA, SITUACOES_EM_ABERTO } from './ouvidoria-do-painel';

/** Avisos para quem atende no órgão; os outros vão para o cidadão. */
export const AVISOS_PARA_QUEM_ATENDE: readonly TipoDeAviso[] = [
  'NOVA_MANIFESTACAO',
  'NOVO_PEDIDO',
  'NOVO_RECURSO',
  'NOVA_SOLICITACAO',
  'ALERTA_DE_PRAZOS',
];

/** Se o envio cair no meio, outra tentativa pega o aviso depois desse prazo. */
export const RESERVA_DO_ENVIO_MINUTOS = 10;

export interface AvisoReservado {
  id: string;
  tipo: TipoDeAviso;
  referenciaId: string | null;
  segredo: string | null;
  tentativas: number;
  criadoEm: Date;
}

/** Órgãos para percorrer no envio (a fila de cada um só aparece dentro de `comOrgao`). */
export async function orgaosParaAvisos(): Promise<{ id: string; slug: string }[]> {
  return obterPrisma().organization.findMany({ select: { id: true, slug: true }, orderBy: { createdAt: 'asc' } });
}

/**
 * Reserva os avisos do órgão prontos para envio: conta a tentativa e empurra a próxima
 * para depois da reserva. Com `SKIP LOCKED`, dois processos não pegam o mesmo aviso.
 */
export async function reservarAvisos(orgaoId: string, agora: Date, limite = 20): Promise<AvisoReservado[]> {
  return comOrgao(orgaoId, async (tx) => {
    const linhas = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM aviso_email
       WHERE enviado_em IS NULL AND descartado_em IS NULL
         AND proxima_tentativa_em <= (${instanteEmUtc(agora)}::timestamptz AT TIME ZONE 'UTC')
       ORDER BY criado_em
       LIMIT ${limite}
       FOR UPDATE SKIP LOCKED`;
    if (linhas.length === 0) return [];
    const ids = linhas.map((linha) => linha.id);
    await tx.avisoEmail.updateMany({
      where: { id: { in: ids } },
      data: { tentativas: { increment: 1 }, proximaTentativaEm: new Date(agora.getTime() + RESERVA_DO_ENVIO_MINUTOS * 60_000) },
    });
    return tx.avisoEmail.findMany({
      where: { id: { in: ids } },
      select: { id: true, tipo: true, referenciaId: true, segredo: true, tentativas: true, criadoEm: true },
      orderBy: { criadoEm: 'asc' },
    });
  });
}

/** Enviado: guarda quantos receberam (sem os endereços) e apaga a chave de consulta. */
export async function marcarAvisoEnviado(orgaoId: string, id: string, destinatarios: number, agora: Date): Promise<void> {
  await comOrgao(orgaoId, (tx) =>
    tx.avisoEmail.updateMany({
      where: { id, enviadoEm: null },
      data: { enviadoEm: agora, destinatarios, segredo: null, ultimoErro: null },
    }),
  );
}

/** Falhou: tenta de novo em `proximaTentativa`; sem ela, desiste (e apaga a chave). */
export async function marcarFalhaDoAviso(
  orgaoId: string,
  id: string,
  erro: string,
  proximaTentativa: Date | null,
  agora: Date,
): Promise<void> {
  const ultimoErro = erro.slice(0, 500);
  await comOrgao(orgaoId, (tx) =>
    tx.avisoEmail.updateMany({
      where: { id, enviadoEm: null },
      data: proximaTentativa
        ? { ultimoErro, proximaTentativaEm: proximaTentativa }
        : { ultimoErro, descartadoEm: agora, segredo: null },
    }),
  );
}

/**
 * Descarta o que não saiu até `limite` (sem SMTP, ou tentativas falhando há dias): a
 * chave de consulta não fica guardada à espera de um envio que não vem.
 */
export async function descartarAvisosVencidos(orgaoId: string, limite: Date, agora: Date): Promise<number> {
  const { count } = await comOrgao(orgaoId, (tx) =>
    tx.avisoEmail.updateMany({
      // O aviso de contrato não vence: é respaldo, e a tela do Super Admin mostra se ele não saiu.
      where: { enviadoEm: null, descartadoEm: null, criadoEm: { lt: limite }, tipo: { not: 'AVISO_DE_CONTRATO' } },
      data: { descartadoEm: agora, segredo: null, ultimoErro: 'Não foi enviado a tempo.' },
    }),
  );
  return count;
}

/** Sem envio (ninguém para receber, registro sumido, aviso vencido): fica o motivo. */
export async function descartarAviso(orgaoId: string, id: string, motivo: string, agora: Date): Promise<void> {
  await comOrgao(orgaoId, (tx) =>
    tx.avisoEmail.updateMany({
      where: { id, enviadoEm: null },
      data: { descartadoEm: agora, ultimoErro: motivo, segredo: null },
    }),
  );
}

// --- O que o texto do aviso precisa -----------------------------------------------

export interface OrgaoDoAviso {
  id: string;
  slug: string;
  nomeOficial: string;
  uf: string;
  /** E-mail público do órgão: vai como "responder para" nos avisos ao cidadão. */
  email: string | null;
  /** Encarregado de dados (LGPD, art. 41): também recebe o aviso de solicitação nova. */
  encarregadoEmail: string | null;
  /** Domínio próprio canônico e verificado; sem ele, o endereço padrão da vitrine. */
  dominio: string | null;
}

export async function orgaoDoAviso(orgaoId: string): Promise<OrgaoDoAviso | null> {
  const prisma = obterPrisma();
  const [organizacao, config, dominio] = await Promise.all([
    prisma.organization.findUnique({ where: { id: orgaoId }, select: { slug: true } }),
    comOrgao(orgaoId, (tx) =>
      tx.orgaoConfig.findUnique({
        where: { orgaoId },
        select: { nomeOficial: true, uf: true, email: true, encarregadoEmail: true },
      }),
    ),
    prisma.dominio.findFirst({
      where: { orgaoId, canonico: true, verificadoEm: { not: null } },
      select: { host: true },
    }),
  ]);
  if (!organizacao || !config) return null;
  return { id: orgaoId, slug: organizacao.slug, ...config, dominio: dominio?.host ?? null };
}

/** Quem atende Ouvidoria e e-SIC hoje: responsável e administradores com conta ativa. */
export async function atendentesDoOrgao(orgaoId: string): Promise<{ nome: string; email: string }[]> {
  const membros = await obterPrisma().member.findMany({
    where: { organizationId: orgaoId, role: { in: ['owner', 'admin'] }, user: { banned: { not: true } } },
    select: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: 'asc' },
  });
  return membros.map((membro) => ({ nome: membro.user.name, email: membro.user.email }));
}

export async function manifestacaoDoAviso(orgaoId: string, id: string) {
  const manifestacao = await comOrgao(orgaoId, (tx) =>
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
        prazo: true,
        prorrogadaEm: true,
      },
    }),
  );
  return manifestacao ? { ...manifestacao, protocolo: formatarProtocolo(manifestacao.ano, manifestacao.numero, CANAL_DA_OUVIDORIA) } : null;
}

export type ManifestacaoDoAviso = NonNullable<Awaited<ReturnType<typeof manifestacaoDoAviso>>>;

export async function pedidoDoAviso(orgaoId: string, id: string) {
  const pedido = await comOrgao(orgaoId, (tx) =>
    tx.pedidoDeInformacao.findFirst({
      where: { id },
      select: {
        id: true,
        ano: true,
        numero: true,
        situacao: true,
        nome: true,
        email: true,
        prazo: true,
        prorrogadoEm: true,
        decisao: true,
        limiteDoRecurso: true,
        recurso: { select: { prazo: true, decisao: true, respondidoEm: true } },
      },
    }),
  );
  return pedido ? { ...pedido, protocolo: formatarProtocolo(pedido.ano, pedido.numero, CANAL_DO_ESIC) } : null;
}

export type PedidoDoAviso = NonNullable<Awaited<ReturnType<typeof pedidoDoAviso>>>;

export async function solicitacaoDoAviso(orgaoId: string, id: string) {
  const solicitacao = await comOrgao(orgaoId, (tx) =>
    tx.solicitacaoDoTitular.findFirst({
      where: { id },
      select: { id: true, ano: true, numero: true, situacao: true, direito: true, nome: true, email: true, prazo: true, decisao: true },
    }),
  );
  return solicitacao ? { ...solicitacao, protocolo: formatarProtocolo(solicitacao.ano, solicitacao.numero, CANAL_DA_LGPD) } : null;
}

export type SolicitacaoDoAviso = NonNullable<Awaited<ReturnType<typeof solicitacaoDoAviso>>>;

// --- Alerta de prazos -------------------------------------------------------------

export interface ItemDoAlerta {
  modulo: 'ouvidoria' | 'esic' | 'recurso' | 'lgpd';
  /** Para o link no painel: a manifestação, o pedido ou a solicitação. */
  id: string;
  protocolo: string;
  prazo: Date;
  responsavelNome: string | null;
}

/**
 * O que vence até `hoje` + DIAS_DE_ALERTA ou já venceu (`hoje` é a data no fuso do
 * órgão): manifestações, pedidos e solicitações do titular em aberto e recursos sem
 * decisão, do prazo mais curto para o mais longo.
 */
export async function itensDoAlertaDePrazos(orgaoId: string, hoje: Date): Promise<ItemDoAlerta[]> {
  const limite = somarDias(hoje, DIAS_DE_ALERTA);
  // Em sequência: a transação é uma conexão só (ver `cliente.ts`).
  const { manifestacoes, pedidos, recursos, solicitacoes } = await comOrgao(orgaoId, async (tx) => {
    const manifestacoes = await tx.manifestacao.findMany({
      where: { situacao: { in: SITUACOES_EM_ABERTO }, prazo: { lte: limite } },
      select: { id: true, ano: true, numero: true, prazo: true, responsavelNome: true },
    });
    const pedidos = await tx.pedidoDeInformacao.findMany({
      where: { situacao: { in: SITUACOES_DO_PEDIDO_EM_ABERTO }, prazo: { lte: limite } },
      select: { id: true, ano: true, numero: true, prazo: true, responsavelNome: true },
    });
    const recursos = await tx.recursoDeInformacao.findMany({
      where: { respondidoEm: null, prazo: { lte: limite } },
      select: { prazo: true, pedido: { select: { id: true, ano: true, numero: true, responsavelNome: true } } },
    });
    const solicitacoes = await tx.solicitacaoDoTitular.findMany({
      where: { situacao: { in: SITUACOES_DA_SOLICITACAO_EM_ABERTO }, prazo: { lte: limite } },
      select: { id: true, ano: true, numero: true, prazo: true, responsavelNome: true },
    });
    return { manifestacoes, pedidos, recursos, solicitacoes };
  });
  return [
    ...manifestacoes.map((m) => ({
      modulo: 'ouvidoria' as const,
      id: m.id,
      protocolo: formatarProtocolo(m.ano, m.numero, CANAL_DA_OUVIDORIA),
      prazo: m.prazo,
      responsavelNome: m.responsavelNome,
    })),
    ...pedidos.map((p) => ({
      modulo: 'esic' as const,
      id: p.id,
      protocolo: formatarProtocolo(p.ano, p.numero, CANAL_DO_ESIC),
      prazo: p.prazo,
      responsavelNome: p.responsavelNome,
    })),
    ...recursos.map((r) => ({
      modulo: 'recurso' as const,
      id: r.pedido.id,
      protocolo: formatarProtocolo(r.pedido.ano, r.pedido.numero, CANAL_DO_ESIC),
      prazo: r.prazo,
      responsavelNome: r.pedido.responsavelNome,
    })),
    ...solicitacoes.map((s) => ({
      modulo: 'lgpd' as const,
      id: s.id,
      protocolo: formatarProtocolo(s.ano, s.numero, CANAL_DA_LGPD),
      prazo: s.prazo,
      responsavelNome: s.responsavelNome,
    })),
  ].sort((a, b) => a.prazo.getTime() - b.prazo.getTime() || a.protocolo.localeCompare(b.protocolo));
}

/** Chave do alerta do dia: um por órgão e data, mesmo com mais de um processo enviando. */
export function chaveDoAlertaDoDia(dia: Date): string {
  return `alertas:${dia.toISOString().slice(0, 10)}`;
}

export async function alertaDoDiaExiste(orgaoId: string, dia: Date): Promise<boolean> {
  const aviso = await comOrgao(orgaoId, (tx) =>
    tx.avisoEmail.findFirst({ where: { chaveUnica: chaveDoAlertaDoDia(dia) }, select: { id: true } }),
  );
  return aviso !== null;
}

/** Enfileira o alerta do dia; se outro processo já enfileirou, não faz nada. */
export async function enfileirarAlertaDoDia(orgaoId: string, dia: Date, agora: Date): Promise<boolean> {
  const { count } = await comOrgao(orgaoId, (tx) =>
    tx.avisoEmail.createMany({
      data: [{ orgaoId, tipo: 'ALERTA_DE_PRAZOS', chaveUnica: chaveDoAlertaDoDia(dia), criadoEm: agora, proximaTentativaEm: agora }],
      skipDuplicates: true,
    }),
  );
  return count > 0;
}
