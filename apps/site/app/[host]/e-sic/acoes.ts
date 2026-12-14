'use server';

import {
  CANAL_DO_ESIC,
  consultarPedido,
  DECISAO_DO_PEDIDO,
  DECISAO_DO_RECURSO,
  type ErroDoRecurso,
  formatarProtocolo,
  lerProtocolo,
  type PedidoNaConsulta,
  recorrer,
  registrarPedido,
  SITUACAO_DO_PEDIDO,
} from '@portal/db';
import { diaNoFuso, fusoDaUf, ipDaRequisicao } from '@portal/ui';
import { headers } from 'next/headers';
import { linkDoArquivo } from '@/lib/arquivos';
import { lerFormularioDePedido, lerRazoesDoRecurso } from '@/lib/esic';
import { consumirUso } from '@/lib/limite';
import { orgaoDaRequisicao } from '@/lib/orgao';
import { verificarTurnstile } from '@/lib/turnstile';

const UMA_HORA = 60 * 60 * 1000;
const ENVIOS_POR_HORA = 3;
const CONSULTAS_POR_HORA = 30;
const RECURSOS_POR_HORA = 5;

/** Data civil (prazos) como o cidadão lê: "21/12/2026". */
const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function dataHora(instante: Date, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, dateStyle: 'short', timeStyle: 'short' }).format(instante).replace(',', ' às');
}

const SEM_PORTAL = 'Não foi possível identificar o portal. Recarregue a página e tente de novo.';

export interface EstadoDoPedido {
  erro?: string;
  erros?: Record<string, string>;
  valores?: Record<string, string>;
  /** Depois do envio: o protocolo, a chave (mostrada uma vez só) e o prazo. */
  recebido?: { protocolo: string; chave: string; prazo: string; email: string };
}

/** Registra o pedido no órgão do host. A chave volta só nesta resposta. */
export async function enviarPedido(_anterior: EstadoDoPedido, formData: FormData): Promise<EstadoDoPedido> {
  const orgao = await orgaoDaRequisicao();
  if (!orgao) return { erro: SEM_PORTAL };
  // Com o e-SIC em outro sistema, o formulário nem aparece; isto barra o envio direto.
  if (orgao.modulos.esic.modo === 'EXTERNO') {
    return { erro: 'O e-SIC desta Câmara agora funciona em outro sistema. Recarregue a página para ver o endereço.' };
  }

  const leitura = lerFormularioDePedido(formData);
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const ip = ipDaRequisicao(await headers());
  // O uso conta já aqui, antes do Turnstile e do banco: envios simultâneos não furam o limite.
  if (!consumirUso(`esic:${orgao.id}:${ip ?? 'sem-ip'}`, ENVIOS_POR_HORA, UMA_HORA)) {
    return { erro: 'Já chegaram vários pedidos deste endereço na última hora. Aguarde um pouco e tente de novo.', valores: leitura.valores };
  }
  if (!(await verificarTurnstile(formData.get('cf-turnstile-response'), ip))) {
    return {
      erro: 'Não foi possível confirmar que o envio foi feito por uma pessoa. Recarregue a página e tente de novo.',
      valores: leitura.valores,
    };
  }

  try {
    const { protocolo, chave, prazo } = await registrarPedido(orgao.id, { ...leitura.dados, ip }, diaNoFuso(new Date(), fusoDaUf(orgao.uf)));
    return { recebido: { protocolo, chave, prazo: DATA.format(prazo), email: leitura.dados.email } };
  } catch (erro) {
    console.error('[e-sic] falha ao registrar o pedido', erro);
    return { erro: 'Não foi possível registrar o pedido agora. Tente de novo em alguns minutos.', valores: leitura.valores };
  }
}

export interface AnexoParaExibir {
  href: string;
  /** Formato e tamanho, como pede o eMAG (ex.: "PDF, 182 KB"). */
  descricao: string | null;
}

/** O que a consulta mostra, já em texto (datas no fuso do órgão). */
export interface PedidoParaExibir {
  protocolo: string;
  situacao: string;
  respondido: boolean;
  recebidoEm: string;
  prazo: string;
  prorrogacao: { em: string; justificativa: string } | null;
  pedido: string;
  decisao: string | null;
  resposta: string | null;
  respondidoEm: string | null;
  anexo: AnexoParaExibir | null;
  /** Último dia para recorrer, quando já há resposta. */
  limiteDoRecurso: string | null;
  podeRecorrer: boolean;
  recurso: {
    razoes: string;
    recebidoEm: string;
    prazo: string;
    decisao: string | null;
    resposta: string | null;
    respondidoEm: string | null;
    anexo: AnexoParaExibir | null;
  } | null;
}

export interface EstadoDaConsultaDoPedido {
  erro?: string;
  protocolo?: string;
  pedido?: PedidoParaExibir;
  /** Erro do formulário de recurso, com o que a pessoa escreveu. */
  erroDoRecurso?: string;
  razoes?: string;
  recursoEnviado?: boolean;
}

function anexo(arquivo: PedidoNaConsulta['arquivo']): AnexoParaExibir | null {
  const link = linkDoArquivo(arquivo, { url: null, formato: null, bytes: null });
  return link ? { href: link.href, descricao: link.descricao } : null;
}

function paraExibir(p: PedidoNaConsulta, fuso: string, hoje: Date): PedidoParaExibir {
  const respondido = p.situacao === 'RESPONDIDO';
  return {
    protocolo: formatarProtocolo(p.ano, p.numero, CANAL_DO_ESIC),
    situacao: SITUACAO_DO_PEDIDO[p.situacao],
    respondido,
    recebidoEm: dataHora(p.recebidoEm, fuso),
    prazo: DATA.format(p.prazo),
    prorrogacao:
      p.prorrogadoEm && p.justificativaProrrogacao ? { em: dataHora(p.prorrogadoEm, fuso), justificativa: p.justificativaProrrogacao } : null,
    pedido: p.pedido,
    decisao: p.decisao ? DECISAO_DO_PEDIDO[p.decisao].rotulo : null,
    resposta: p.resposta,
    respondidoEm: p.respondidoEm ? dataHora(p.respondidoEm, fuso) : null,
    anexo: anexo(p.arquivo),
    limiteDoRecurso: p.limiteDoRecurso ? DATA.format(p.limiteDoRecurso) : null,
    podeRecorrer: respondido && !p.recurso && p.limiteDoRecurso !== null && hoje <= p.limiteDoRecurso,
    recurso: p.recurso
      ? {
          razoes: p.recurso.razoes,
          recebidoEm: dataHora(p.recurso.recebidoEm, fuso),
          prazo: DATA.format(p.recurso.prazo),
          decisao: p.recurso.decisao ? DECISAO_DO_RECURSO[p.recurso.decisao].rotulo : null,
          resposta: p.recurso.resposta,
          respondidoEm: p.recurso.respondidoEm ? dataHora(p.recurso.respondidoEm, fuso) : null,
          anexo: anexo(p.recurso.arquivo),
        }
      : null,
  };
}

const NAO_ENCONTRADO =
  'Não encontramos um pedido com esse protocolo e essa chave. Confira os dois (a chave diferencia maiúsculas de minúsculas).';

/** Protocolo e chave do formulário, conferidos por formato antes de ir ao banco. */
function lerAcesso(formData: FormData): { protocolo: string; chave: string; erro?: string } {
  const protocolo = String(formData.get('protocolo') ?? '').trim();
  const chave = String(formData.get('chave') ?? '').trim();
  if (!lerProtocolo(protocolo, CANAL_DO_ESIC)) return { protocolo, chave, erro: 'Protocolo inválido. Ele tem o formato SIC-2026-000001.' };
  if (!chave) return { protocolo, chave, erro: 'Escreva a chave de consulta que apareceu quando você enviou o pedido.' };
  return { protocolo, chave };
}

export async function consultarPedidoNaVitrine(_anterior: EstadoDaConsultaDoPedido, formData: FormData): Promise<EstadoDaConsultaDoPedido> {
  const orgao = await orgaoDaRequisicao();
  if (!orgao) return { erro: SEM_PORTAL };
  const { protocolo, chave, erro } = lerAcesso(formData);

  // Toda tentativa conta: quem erra muito não fica testando chaves.
  const limite = `consulta-esic:${orgao.id}:${ipDaRequisicao(await headers()) ?? 'sem-ip'}`;
  if (!consumirUso(limite, CONSULTAS_POR_HORA, UMA_HORA)) {
    return { erro: 'Muitas consultas deste endereço na última hora. Aguarde um pouco e tente de novo.', protocolo };
  }
  if (erro) return { erro, protocolo };

  const encontrado = await consultarPedido(orgao.id, protocolo, chave);
  if (!encontrado) return { erro: NAO_ENCONTRADO, protocolo };
  const fuso = fusoDaUf(orgao.uf);
  return { protocolo, pedido: paraExibir(encontrado, fuso, diaNoFuso(new Date(), fuso)) };
}

const ERRO_DO_RECURSO: Record<ErroDoRecurso, string> = {
  'nao-encontrado': NAO_ENCONTRADO,
  'sem-resposta': 'Só dá para recorrer depois da resposta ao pedido.',
  'fora-do-prazo': 'O prazo para recorrer (10 dias depois da resposta) já terminou.',
  'ja-recorreu': 'Este pedido já tem um recurso.',
};

/** Recurso à autoridade superior, pela própria consulta (com o protocolo e a chave). */
export async function recorrerNaVitrine(_anterior: EstadoDaConsultaDoPedido, formData: FormData): Promise<EstadoDaConsultaDoPedido> {
  const orgao = await orgaoDaRequisicao();
  if (!orgao) return { erro: SEM_PORTAL };
  const { protocolo, chave, erro } = lerAcesso(formData);
  if (erro) return { erro, protocolo };

  // O uso conta já aqui, antes de buscar o pedido: recursos simultâneos não furam o limite.
  const limite = `recurso-esic:${orgao.id}:${ipDaRequisicao(await headers()) ?? 'sem-ip'}`;
  if (!consumirUso(limite, RECURSOS_POR_HORA, UMA_HORA)) {
    return { erro: 'Muitos recursos deste endereço na última hora. Aguarde um pouco e tente de novo.', protocolo };
  }

  const fuso = fusoDaUf(orgao.uf);
  const hoje = diaNoFuso(new Date(), fuso);
  const atual = await consultarPedido(orgao.id, protocolo, chave);
  if (!atual) return { erro: NAO_ENCONTRADO, protocolo };

  const leitura = lerRazoesDoRecurso(formData);
  if (!leitura.ok) return { protocolo, pedido: paraExibir(atual, fuso, hoje), erroDoRecurso: leitura.erro, razoes: leitura.razoes };

  const resultado = await recorrer(orgao.id, protocolo, chave, leitura.razoes, hoje);
  if (!resultado.ok) {
    return { protocolo, pedido: paraExibir(atual, fuso, hoje), erroDoRecurso: ERRO_DO_RECURSO[resultado.erro], razoes: leitura.razoes };
  }
  const depois = await consultarPedido(orgao.id, protocolo, chave);
  return depois ? { protocolo, pedido: paraExibir(depois, fuso, hoje), recursoEnviado: true } : { erro: NAO_ENCONTRADO, protocolo };
}
