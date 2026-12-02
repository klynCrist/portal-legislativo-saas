'use server';

import {
  CANAL_DA_LGPD,
  consultarSolicitacao,
  DECISAO_DA_SOLICITACAO,
  DIREITO_DO_TITULAR,
  formatarProtocolo,
  lerProtocolo,
  registrarSolicitacao,
  SITUACAO_DA_SOLICITACAO,
  type SolicitacaoNaConsulta,
} from '@portal/db';
import { diaNoFuso, fusoDaUf, ipDaRequisicao } from '@portal/ui';
import { headers } from 'next/headers';
import { linkDoArquivo } from '@/lib/arquivos';
import { lerFormularioDeSolicitacao } from '@/lib/lgpd';
import { dentroDoLimite, registrarUso } from '@/lib/limite';
import { orgaoDaRequisicao } from '@/lib/orgao';
import { verificarTurnstile } from '@/lib/turnstile';

const UMA_HORA = 60 * 60 * 1000;
const ENVIOS_POR_HORA = 3;
const CONSULTAS_POR_HORA = 30;

/** Data civil (prazos) como o cidadão lê: "11/12/2026". */
const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function dataHora(instante: Date, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, dateStyle: 'short', timeStyle: 'short' }).format(instante).replace(',', ' às');
}

const SEM_PORTAL = 'Não foi possível identificar o portal. Recarregue a página e tente de novo.';

export interface EstadoDaSolicitacao {
  erro?: string;
  erros?: Record<string, string>;
  valores?: Record<string, string>;
  /** Depois do envio: o protocolo, a chave (mostrada uma vez só), o prazo e o e-mail da confirmação. */
  recebida?: { protocolo: string; chave: string; prazo: string; email: string };
}

/** Registra a solicitação no órgão do host. A chave volta só nesta resposta. */
export async function enviarSolicitacao(_anterior: EstadoDaSolicitacao, formData: FormData): Promise<EstadoDaSolicitacao> {
  const orgao = await orgaoDaRequisicao();
  if (!orgao) return { erro: SEM_PORTAL };

  const leitura = lerFormularioDeSolicitacao(formData);
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const ip = ipDaRequisicao(await headers());
  const limite = `lgpd:${orgao.id}:${ip ?? 'sem-ip'}`;
  if (!dentroDoLimite(limite, ENVIOS_POR_HORA, UMA_HORA)) {
    return {
      erro: 'Já chegaram várias solicitações deste endereço na última hora. Aguarde um pouco e tente de novo.',
      valores: leitura.valores,
    };
  }
  if (!(await verificarTurnstile(formData.get('cf-turnstile-response'), ip))) {
    return {
      erro: 'Não foi possível confirmar que o envio foi feito por uma pessoa. Recarregue a página e tente de novo.',
      valores: leitura.valores,
    };
  }

  try {
    const { protocolo, chave, prazo } = await registrarSolicitacao(
      orgao.id,
      { ...leitura.dados, ip },
      diaNoFuso(new Date(), fusoDaUf(orgao.uf)),
    );
    registrarUso(limite, UMA_HORA);
    return { recebida: { protocolo, chave, prazo: DATA.format(prazo), email: leitura.dados.email } };
  } catch (erro) {
    console.error('[lgpd] falha ao registrar a solicitação', erro);
    return { erro: 'Não foi possível registrar a solicitação agora. Tente de novo em alguns minutos.', valores: leitura.valores };
  }
}

/** O que a consulta mostra, já em texto (datas no fuso do órgão). */
export interface SolicitacaoParaExibir {
  protocolo: string;
  situacao: string;
  respondida: boolean;
  direito: string;
  recebidaEm: string;
  prazo: string;
  descricao: string;
  decisao: string | null;
  resposta: string | null;
  respondidaEm: string | null;
  anexo: { href: string; descricao: string | null } | null;
}

export interface EstadoDaConsultaDaSolicitacao {
  erro?: string;
  protocolo?: string;
  solicitacao?: SolicitacaoParaExibir;
}

function paraExibir(s: SolicitacaoNaConsulta, fuso: string): SolicitacaoParaExibir {
  const link = linkDoArquivo(s.arquivo, { url: null, formato: null, bytes: null });
  return {
    protocolo: formatarProtocolo(s.ano, s.numero, CANAL_DA_LGPD),
    situacao: SITUACAO_DA_SOLICITACAO[s.situacao],
    respondida: s.situacao === 'RESPONDIDA',
    direito: DIREITO_DO_TITULAR[s.direito].rotulo,
    recebidaEm: dataHora(s.recebidaEm, fuso),
    prazo: DATA.format(s.prazo),
    descricao: s.descricao,
    decisao: s.decisao ? DECISAO_DA_SOLICITACAO[s.decisao].rotulo : null,
    resposta: s.resposta,
    respondidaEm: s.respondidaEm ? dataHora(s.respondidaEm, fuso) : null,
    anexo: link ? { href: link.href, descricao: link.descricao } : null,
  };
}

const NAO_ENCONTRADA =
  'Não encontramos uma solicitação com esse protocolo e essa chave. Confira os dois (a chave diferencia maiúsculas de minúsculas).';

export async function consultarSolicitacaoNaVitrine(
  _anterior: EstadoDaConsultaDaSolicitacao,
  formData: FormData,
): Promise<EstadoDaConsultaDaSolicitacao> {
  const orgao = await orgaoDaRequisicao();
  if (!orgao) return { erro: SEM_PORTAL };
  const protocolo = String(formData.get('protocolo') ?? '').trim();
  const chave = String(formData.get('chave') ?? '').trim();

  // Toda tentativa conta: quem erra muito não fica testando chaves.
  const limite = `consulta-lgpd:${orgao.id}:${ipDaRequisicao(await headers()) ?? 'sem-ip'}`;
  if (!dentroDoLimite(limite, CONSULTAS_POR_HORA, UMA_HORA)) {
    return { erro: 'Muitas consultas deste endereço na última hora. Aguarde um pouco e tente de novo.', protocolo };
  }
  registrarUso(limite, UMA_HORA);
  if (!lerProtocolo(protocolo, CANAL_DA_LGPD)) return { erro: 'Protocolo inválido. Ele tem o formato LGPD-2026-000001.', protocolo };
  if (!chave) return { erro: 'Escreva a chave de consulta que apareceu quando você enviou a solicitação.', protocolo };

  const encontrada = await consultarSolicitacao(orgao.id, protocolo, chave);
  if (!encontrada) return { erro: NAO_ENCONTRADA, protocolo };
  return { protocolo, solicitacao: paraExibir(encontrada, fusoDaUf(orgao.uf)) };
}
