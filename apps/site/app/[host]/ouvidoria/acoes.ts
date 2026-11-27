'use server';

import {
  CANAL_DA_OUVIDORIA,
  consultarManifestacao,
  formatarProtocolo,
  lerProtocolo,
  registrarManifestacao,
  SITUACAO_DA_MANIFESTACAO,
  TIPO_DE_MANIFESTACAO,
} from '@portal/db';
import { diaNoFuso, fusoDaUf, ipDaRequisicao } from '@portal/ui';
import { headers } from 'next/headers';
import { dentroDoLimite, registrarUso } from '@/lib/limite';
import { orgaoDaRequisicao } from '@/lib/orgao';
import { lerFormularioDeManifestacao } from '@/lib/ouvidoria';
import { verificarTurnstile } from '@/lib/turnstile';

const UMA_HORA = 60 * 60 * 1000;
/** Cidadão de verdade raramente manda mais que isso numa hora; robô manda dezenas. */
const ENVIOS_POR_HORA = 3;
const CONSULTAS_POR_HORA = 30;

/** Data civil (prazo) como o cidadão lê: "21/12/2026". */
const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function dataHora(instante: Date, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, dateStyle: 'short', timeStyle: 'short' }).format(instante).replace(',', ' às');
}

export interface EstadoDoEnvio {
  erro?: string;
  erros?: Record<string, string>;
  valores?: Record<string, string>;
  /** Depois do envio: o protocolo, a chave (mostrada uma vez só) e o prazo. */
  recebida?: { protocolo: string; chave: string; prazo: string; email: string | null };
}

/** Registra a manifestação no órgão do host. A chave volta só nesta resposta. */
export async function enviarManifestacao(_anterior: EstadoDoEnvio, formData: FormData): Promise<EstadoDoEnvio> {
  const orgao = await orgaoDaRequisicao();
  if (!orgao) return { erro: 'Não foi possível identificar o portal. Recarregue a página e tente de novo.' };
  // Com a Ouvidoria em outro sistema, o formulário nem aparece; isto barra o envio direto.
  if (orgao.modulos.ouvidoria.modo === 'EXTERNO') {
    return { erro: 'A Ouvidoria desta Câmara agora funciona em outro sistema. Recarregue a página para ver o endereço.' };
  }

  const leitura = lerFormularioDeManifestacao(formData);
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const ip = ipDaRequisicao(await headers());
  const limite = `ouvidoria:${orgao.id}:${ip ?? 'sem-ip'}`;
  if (!dentroDoLimite(limite, ENVIOS_POR_HORA, UMA_HORA)) {
    return {
      erro: 'Já chegaram várias manifestações deste endereço na última hora. Aguarde um pouco e tente de novo.',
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
    const { protocolo, chave, prazo } = await registrarManifestacao(
      orgao.id,
      { ...leitura.dados, ip },
      diaNoFuso(new Date(), fusoDaUf(orgao.uf)),
    );
    registrarUso(limite, UMA_HORA);
    // A confirmação (com a chave) vai para o e-mail que a pessoa deu; anônima, para ninguém.
    const email = leitura.dados.anonima ? null : leitura.dados.email;
    return { recebida: { protocolo, chave, prazo: DATA.format(prazo), email } };
  } catch (erro) {
    console.error('[ouvidoria] falha ao registrar a manifestação', erro);
    return { erro: 'Não foi possível registrar a manifestação agora. Tente de novo em alguns minutos.', valores: leitura.valores };
  }
}

/** O que a consulta mostra, já em texto (datas no fuso do órgão). */
export interface ManifestacaoParaExibir {
  protocolo: string;
  tipo: string;
  situacao: string;
  conclusao: 'respondida' | 'arquivada' | null;
  recebidaEm: string;
  prazo: string;
  prorrogacao: { em: string; justificativa: string } | null;
  anonima: boolean;
  assunto: string;
  mensagem: string;
  resposta: string | null;
  concluidaEm: string | null;
}

export interface EstadoDaConsulta {
  erro?: string;
  protocolo?: string;
  manifestacao?: ManifestacaoParaExibir;
}

const NAO_ENCONTRADA = 'Não encontramos uma manifestação com esse protocolo e essa chave. Confira os dois (a chave diferencia maiúsculas de minúsculas).';

export async function consultarManifestacaoNaVitrine(_anterior: EstadoDaConsulta, formData: FormData): Promise<EstadoDaConsulta> {
  const orgao = await orgaoDaRequisicao();
  if (!orgao) return { erro: 'Não foi possível identificar o portal. Recarregue a página e tente de novo.' };
  const protocolo = String(formData.get('protocolo') ?? '').trim();
  const chave = String(formData.get('chave') ?? '').trim();

  // Toda tentativa conta: quem erra muito não fica testando chaves.
  const limite = `consulta:${orgao.id}:${ipDaRequisicao(await headers()) ?? 'sem-ip'}`;
  if (!dentroDoLimite(limite, CONSULTAS_POR_HORA, UMA_HORA)) {
    return { erro: 'Muitas consultas deste endereço na última hora. Aguarde um pouco e tente de novo.', protocolo };
  }
  registrarUso(limite, UMA_HORA);

  if (!lerProtocolo(protocolo, CANAL_DA_OUVIDORIA)) return { erro: 'Protocolo inválido. Ele tem o formato OUV-2026-000001.', protocolo };
  if (!chave) return { erro: 'Escreva a chave de consulta que apareceu quando você enviou a manifestação.', protocolo };

  const encontrada = await consultarManifestacao(orgao.id, protocolo, chave);
  if (!encontrada) return { erro: NAO_ENCONTRADA, protocolo };

  const fuso = fusoDaUf(orgao.uf);
  return {
    protocolo,
    manifestacao: {
      protocolo: formatarProtocolo(encontrada.ano, encontrada.numero, CANAL_DA_OUVIDORIA),
      tipo: TIPO_DE_MANIFESTACAO[encontrada.tipo].rotulo,
      situacao: SITUACAO_DA_MANIFESTACAO[encontrada.situacao],
      conclusao: encontrada.situacao === 'RESPONDIDA' ? 'respondida' : encontrada.situacao === 'ARQUIVADA' ? 'arquivada' : null,
      recebidaEm: dataHora(encontrada.recebidaEm, fuso),
      prazo: DATA.format(encontrada.prazo),
      prorrogacao:
        encontrada.prorrogadaEm && encontrada.justificativaProrrogacao
          ? { em: dataHora(encontrada.prorrogadaEm, fuso), justificativa: encontrada.justificativaProrrogacao }
          : null,
      anonima: encontrada.anonima,
      assunto: encontrada.assunto,
      mensagem: encontrada.mensagem,
      resposta: encontrada.resposta,
      concluidaEm: encontrada.concluidaEm ? dataHora(encontrada.concluidaEm, fuso) : null,
    },
  };
}
