/**
 * Envio dos avisos por e-mail (Fase 5c), órgão por órgão: enfileira o alerta de prazos
 * do dia (às 7h no fuso do órgão), descarta o que venceu e envia o que está na fila,
 * com novas tentativas quando o envio falha. Roda dentro do painel (`instrumentation.ts`),
 * com o papel do painel e o RLS de cada órgão.
 */
import {
  abrirSegredo,
  alertaDoDiaExiste,
  atendentesDoOrgao,
  avisoDoContratoParaEnvio,
  AVISOS_PARA_QUEM_ATENDE,
  type AvisoReservado,
  descartarAviso,
  descartarAvisosVencidos,
  enfileirarAlertaDoDia,
  itensDoAlertaDePrazos,
  manifestacaoDoAviso,
  marcarAvisoEnviado,
  marcarFalhaDoAviso,
  type OrgaoDoAviso,
  orgaoDoAviso,
  orgaosParaAvisos,
  pedidoDoAviso,
  reservarAvisos,
  solicitacaoDoAviso,
  type TipoDeAviso,
} from '@portal/db';
import { dataHoraNoFuso, diaNoFuso, fusoDaUf } from '@portal/ui';
import { enderecoNaVitrine } from '../requisicao';
import { processarContratos } from './contratos';
import { type ContextoDoAviso, type DadosDoAviso, montarAviso } from './mensagens';
import { limparDadosVencidos } from './retencao';
import { type Transporte, transporteDoAmbiente } from './transporte';

/** Hora (no fuso do órgão) a partir da qual sai o alerta de prazos do dia. */
export const HORA_DO_ALERTA = 7;
export const TENTATIVAS_MAXIMAS = 8;
/** Aviso que não saiu em 3 dias é descartado, com a chave de consulta que levava. */
export const VALIDADE_DO_AVISO_DIAS = 3;

const MINUTO = 60_000;
const ESPERAS_EM_MINUTOS = [1, 5, 15, 60, 180];

/** Avisos de uma manifestação e de uma solicitação do titular; os outros (menos o alerta) tratam de um pedido. */
const AVISOS_DA_OUVIDORIA: readonly TipoDeAviso[] = [
  'MANIFESTACAO_RECEBIDA',
  'MANIFESTACAO_PRORROGADA',
  'MANIFESTACAO_CONCLUIDA',
  'NOVA_MANIFESTACAO',
];
const AVISOS_DA_LGPD: readonly TipoDeAviso[] = ['SOLICITACAO_RECEBIDA', 'SOLICITACAO_RESPONDIDA', 'NOVA_SOLICITACAO'];

/** Espera antes da próxima tentativa: 1, 5, 15 e 60 minutos, depois de 3 em 3 horas. */
export function esperaDaTentativa(tentativas: number): number {
  return (ESPERAS_EM_MINUTOS[Math.min(Math.max(tentativas, 1), ESPERAS_EM_MINUTOS.length) - 1] ?? 180) * MINUTO;
}

/** Já passou da hora do alerta, no fuso do órgão? */
export function horaDoAlerta(agora: Date, fuso: string): boolean {
  return Number(dataHoraNoFuso(agora, fuso).slice(11, 13)) >= HORA_DO_ALERTA;
}

function semBarraNoFim(endereco: string | null | undefined): string | null {
  return endereco ? endereco.replace(/\/+$/, '') : null;
}

/** Endereços do portal (domínio próprio canônico ou o padrão) e do painel, para os links. */
export function contextoDoOrgao(
  orgao: OrgaoDoAviso,
  ambiente: { URL_DA_VITRINE?: string; BETTER_AUTH_URL?: string } = {
    URL_DA_VITRINE: process.env.URL_DA_VITRINE,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  },
): ContextoDoAviso {
  return {
    orgao: { nomeOficial: orgao.nomeOficial, email: orgao.email, encarregadoEmail: orgao.encarregadoEmail },
    portal: orgao.dominio ? `https://${orgao.dominio}` : semBarraNoFim(enderecoNaVitrine(orgao.slug, '/', ambiente.URL_DA_VITRINE)),
    painel: semBarraNoFim(ambiente.BETTER_AUTH_URL),
  };
}

export interface ResumoDoEnvio {
  enviados: number;
  descartados: number;
  falhas: number;
  alertas: number;
  /** Trabalho do prazo dos contratos (Fase 7a). */
  lembretes: number;
  bloqueios: number;
}

/** Órgãos cujo alerta do dia já foi conferido por este processo (o banco garante um só). */
const alertasConferidos = new Map<string, string>();

async function conferirAlertaDoDia(orgao: OrgaoDoAviso, agora: Date, resumo: ResumoDoEnvio): Promise<void> {
  const fuso = fusoDaUf(orgao.uf);
  if (!horaDoAlerta(agora, fuso)) return;
  const hoje = diaNoFuso(agora, fuso);
  const dia = hoje.toISOString().slice(0, 10);
  if (alertasConferidos.get(orgao.id) === dia) return;
  if (!(await alertaDoDiaExiste(orgao.id, hoje)) && (await itensDoAlertaDePrazos(orgao.id, hoje)).length > 0) {
    if (await enfileirarAlertaDoDia(orgao.id, hoje, agora)) resumo.alertas += 1;
  }
  alertasConferidos.set(orgao.id, dia);
}

/** O que o texto do aviso precisa, buscado na hora do envio (o registro como está agora). */
async function dadosDoAviso(orgao: OrgaoDoAviso, aviso: AvisoReservado, agora: Date): Promise<DadosDoAviso> {
  // A chave de consulta vem cifrada da vitrine; sem a chave privada (ou cifrada com outra), o
  // e-mail sai sem ela e pede a que apareceu na tela.
  const dados: DadosDoAviso = { tipo: aviso.tipo, segredo: abrirSegredo(aviso.segredo) };
  if (AVISOS_PARA_QUEM_ATENDE.includes(aviso.tipo)) dados.atendentes = await atendentesDoOrgao(orgao.id);
  if (aviso.tipo === 'ALERTA_DE_PRAZOS') {
    const hoje = diaNoFuso(agora, fusoDaUf(orgao.uf));
    dados.alerta = { itens: await itensDoAlertaDePrazos(orgao.id, hoje), hoje };
  } else if (aviso.tipo === 'AVISO_DE_CONTRATO') {
    dados.avisoDoContrato = aviso.referenciaId ? await avisoDoContratoParaEnvio(orgao.id, aviso.referenciaId) : null;
  } else if (aviso.referenciaId && AVISOS_DA_OUVIDORIA.includes(aviso.tipo)) {
    dados.manifestacao = await manifestacaoDoAviso(orgao.id, aviso.referenciaId);
  } else if (aviso.referenciaId && AVISOS_DA_LGPD.includes(aviso.tipo)) {
    dados.solicitacao = await solicitacaoDoAviso(orgao.id, aviso.referenciaId);
  } else if (aviso.referenciaId) {
    dados.pedido = await pedidoDoAviso(orgao.id, aviso.referenciaId);
  }
  return dados;
}

async function enviarAviso(
  orgao: OrgaoDoAviso,
  contexto: ContextoDoAviso,
  aviso: AvisoReservado,
  transporte: Transporte,
  agora: Date,
  resumo: ResumoDoEnvio,
): Promise<void> {
  const montagem = montarAviso(await dadosDoAviso(orgao, aviso, agora), contexto);
  if (!montagem.ok) {
    await descartarAviso(orgao.id, aviso.id, montagem.motivo, agora);
    resumo.descartados += 1;
    return;
  }
  try {
    const { aceitos } = await transporte.enviar({ ...montagem.email, nomeDoRemetente: montagem.email.nomeDoRemetente ?? orgao.nomeOficial });
    if (aceitos === 0) throw new Error('Nenhum destinatário aceitou o e-mail.');
    await marcarAvisoEnviado(orgao.id, aviso.id, aceitos, new Date());
    resumo.enviados += 1;
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    const proxima = aviso.tentativas >= TENTATIVAS_MAXIMAS ? null : new Date(Date.now() + esperaDaTentativa(aviso.tentativas));
    await marcarFalhaDoAviso(orgao.id, aviso.id, mensagem, proxima, new Date());
    resumo.falhas += 1;
  }
}

async function processarOrgao(orgaoId: string, agora: Date, transporte: Transporte | null, resumo: ResumoDoEnvio): Promise<void> {
  const orgao = await orgaoDoAviso(orgaoId);
  if (!orgao) return;
  await conferirAlertaDoDia(orgao, agora, resumo);
  resumo.descartados += await descartarAvisosVencidos(
    orgaoId,
    new Date(agora.getTime() - VALIDADE_DO_AVISO_DIAS * 24 * 60 * MINUTO),
    agora,
  );
  // Sem como enviar, a fila espera (e o que vencer acima é descartado).
  if (!transporte) return;
  const contexto = contextoDoOrgao(orgao);
  for (const aviso of await reservarAvisos(orgaoId, agora)) {
    await enviarAviso(orgao, contexto, aviso, transporte, agora, resumo);
  }
}

/** Uma rodada pelos órgãos. Erro num órgão não impede os outros. */
export async function processarAvisos(
  opcoes: { agora?: Date; transporte?: Transporte | null } = {},
): Promise<ResumoDoEnvio> {
  const agora = opcoes.agora ?? new Date();
  const transporte = opcoes.transporte === undefined ? transporteDoAmbiente() : opcoes.transporte;
  const resumo: ResumoDoEnvio = { enviados: 0, descartados: 0, falhas: 0, alertas: 0, lembretes: 0, bloqueios: 0 };
  // Primeiro o prazo dos contratos: o aviso que ele grava já sai nesta rodada.
  try {
    const contratos = await processarContratos(agora);
    resumo.lembretes = contratos.lembretes;
    resumo.bloqueios = contratos.bloqueios;
  } catch (erro) {
    console.error('[contratos]', erro);
  }
  // Uma vez por dia: IP dos protocolos e registro de acessos (6 meses) e .eml em disco (7 dias).
  try {
    const limpeza = await limparDadosVencidos(agora);
    if (limpeza && (limpeza.ips || limpeza.acessos || limpeza.emails)) {
      console.info(`[limpeza] ${limpeza.ips} IP(s) de protocolo, ${limpeza.acessos} registro(s) de acesso e ${limpeza.emails} e-mail(s) em disco`);
    }
  } catch (erro) {
    console.error('[limpeza]', erro);
  }
  for (const { id } of await orgaosParaAvisos()) {
    try {
      await processarOrgao(id, agora, transporte, resumo);
    } catch (erro) {
      console.error(`[avisos] órgão ${id}:`, erro);
    }
  }
  return resumo;
}

/** Para os testes: esquece os alertas conferidos por este processo. */
export function esquecerAlertasConferidos(): void {
  alertasConferidos.clear();
}
