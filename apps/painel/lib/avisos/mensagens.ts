/**
 * Texto dos avisos por e-mail (Fase 5c), em texto simples. Funções puras: recebem o
 * registro como está na hora do envio e devolvem o e-mail, ou o motivo de não enviar.
 *
 * - Ao cidadão: só o protocolo, o prazo e o caminho da consulta; nunca o texto da
 *   resposta. A chave de consulta vai só na confirmação de recebimento.
 * - A quem atende: nem nome, nem e-mail, nem o texto do cidadão (o painel mostra).
 */
import {
  type AvisoDoContratoParaEnvio,
  DIAS_DE_ALERTA,
  DIREITO_DO_TITULAR,
  type ItemDoAlerta,
  type ManifestacaoDoAviso,
  type PedidoDoAviso,
  type SolicitacaoDoAviso,
  TIPO_DE_MANIFESTACAO,
  type TipoDeAviso,
} from '@portal/db';
import { diasAte } from '@portal/ui';

export interface ContextoDoAviso {
  /** `encarregadoEmail`: o encarregado de dados também recebe o aviso de solicitação nova. */
  orgao: { nomeOficial: string; email: string | null; encarregadoEmail?: string | null };
  /** Endereço do portal do órgão, sem barra no fim (`null` sem configuração). */
  portal: string | null;
  /** Endereço do painel, sem barra no fim. */
  painel: string | null;
}

export interface DadosDoAviso {
  tipo: TipoDeAviso;
  /** Chave de consulta, só na confirmação de recebimento. */
  segredo: string | null;
  manifestacao?: ManifestacaoDoAviso | null;
  pedido?: PedidoDoAviso | null;
  solicitacao?: SolicitacaoDoAviso | null;
  atendentes?: { nome: string; email: string }[];
  alerta?: { itens: ItemDoAlerta[]; hoje: Date };
  /** Aviso de contrato (Fase 7a): texto e destinatários gravados no `aviso_contrato`. */
  avisoDoContrato?: AvisoDoContratoParaEnvio | null;
}

export interface EmailMontado {
  para: string[];
  assunto: string;
  texto: string;
  /** Avisos ao cidadão: o e-mail público do órgão, para ele responder. */
  responderPara: string | null;
  /** Quem assina no remetente; sem ele, o nome do órgão (o aviso de contrato é da WWS). */
  nomeDoRemetente?: string;
}

export type Montagem = { ok: true; email: EmailMontado } | { ok: false; motivo: string };

/** Datas civis (prazos) ficam à meia-noite UTC. */
const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function primeiroNome(nome: string | null): string | null {
  return nome?.trim().split(/\s+/)[0] || null;
}

function saudacao(nome: string | null): string {
  const primeiro = primeiroNome(nome);
  return primeiro ? `Olá, ${primeiro}.` : 'Olá.';
}

function rodapeDoCidadao(contexto: ContextoDoAviso): string {
  const contato = contexto.orgao.email
    ? 'Para falar com a equipe, responda a este e-mail.'
    : contexto.portal
      ? `Para falar com a equipe, use os contatos em ${contexto.portal}.`
      : 'Para falar com a equipe, use os contatos do portal.';
  return `--\n${contexto.orgao.nomeOficial}\nMensagem automática do portal. ${contato}`;
}

function rodapeDeQuemAtende(contexto: ContextoDoAviso): string {
  return `--\n${contexto.orgao.nomeOficial}\nAviso automático do painel, para quem atende a Ouvidoria, o e-SIC e as solicitações da LGPD deste órgão.`;
}

function consulta(contexto: ContextoDoAviso, caminho: string, nome: string): string {
  return contexto.portal ? `${contexto.portal}${caminho}` : `a ${nome} no portal`;
}

function noPainel(contexto: ContextoDoAviso, caminho: string): string | null {
  return contexto.painel ? `${contexto.painel}${caminho}` : null;
}

function ao(cidadao: { email: string | null; nome: string | null }, contexto: ContextoDoAviso, assunto: string, corpo: string[]): Montagem {
  if (!cidadao.email) return { ok: false, motivo: 'Sem e-mail do cidadão.' };
  return {
    ok: true,
    email: {
      para: [cidadao.email],
      assunto,
      texto: [saudacao(cidadao.nome), '', ...corpo, '', rodapeDoCidadao(contexto)].join('\n'),
      responderPara: contexto.orgao.email,
    },
  };
}

function aQuemAtende(
  dados: DadosDoAviso,
  contexto: ContextoDoAviso,
  assunto: string,
  corpo: string[],
  outros: (string | null | undefined)[] = [],
): Montagem {
  const enderecos = [...(dados.atendentes ?? []).map((pessoa) => pessoa.email), ...outros];
  const para = [...new Set(enderecos.filter((email): email is string => Boolean(email)).map((email) => email.toLowerCase()))];
  if (para.length === 0) return { ok: false, motivo: 'Ninguém para receber: o órgão não tem responsável nem administrador.' };
  return {
    ok: true,
    email: { para, assunto, texto: [...corpo, '', rodapeDeQuemAtende(contexto)].join('\n'), responderPara: null },
  };
}

// --- Ouvidoria --------------------------------------------------------------------

function avisoDaOuvidoria(dados: DadosDoAviso, m: ManifestacaoDoAviso, contexto: ContextoDoAviso): Montagem {
  const tipo = TIPO_DE_MANIFESTACAO[m.tipo].rotulo;
  const link = consulta(contexto, '/ouvidoria/consulta', 'consulta da Ouvidoria');
  switch (dados.tipo) {
    case 'MANIFESTACAO_RECEBIDA':
      return ao(m, contexto, `Manifestação recebida: ${m.protocolo}`, [
        `${contexto.orgao.nomeOficial} recebeu a sua manifestação (${tipo.toLowerCase()}).`,
        '',
        `Protocolo: ${m.protocolo}`,
        ...(dados.segredo ? [`Chave de consulta: ${dados.segredo}`] : []),
        `Prazo para a resposta: ${DATA.format(m.prazo)} (Lei 13.460/2017, art. 16)`,
        '',
        dados.segredo
          ? `Para acompanhar, abra ${link} e informe o protocolo e a chave. Guarde este e-mail: a chave não é enviada de novo, e só quem a tem abre a manifestação.`
          : `Para acompanhar, abra ${link} e informe o protocolo e a chave que apareceu na tela.`,
      ]);
    case 'MANIFESTACAO_PRORROGADA':
      return ao(m, contexto, `Prazo prorrogado: ${m.protocolo}`, [
        `O prazo para responder à sua manifestação ${m.protocolo} foi prorrogado até ${DATA.format(m.prazo)}.`,
        `A justificativa está na consulta: ${link}, com o protocolo e a chave de consulta.`,
      ]);
    case 'MANIFESTACAO_CONCLUIDA':
      if (m.situacao === 'RESPONDIDA') {
        return ao(m, contexto, `Manifestação respondida: ${m.protocolo}`, [
          `${contexto.orgao.nomeOficial} respondeu à sua manifestação ${m.protocolo}.`,
          `Leia a resposta em ${link}, com o protocolo e a chave de consulta.`,
        ]);
      }
      if (m.situacao === 'ARQUIVADA') {
        return ao(m, contexto, `Manifestação arquivada: ${m.protocolo}`, [
          `A sua manifestação ${m.protocolo} foi arquivada.`,
          `O motivo está em ${link}, com o protocolo e a chave de consulta.`,
        ]);
      }
      return { ok: false, motivo: 'A manifestação voltou a ficar em aberto.' };
    case 'NOVA_MANIFESTACAO': {
      const atender = noPainel(contexto, `/ouvidoria/${m.id}`);
      return aQuemAtende(dados, contexto, `Nova manifestação na Ouvidoria: ${m.protocolo}`, [
        `Chegou pelo portal uma manifestação (${tipo.toLowerCase()}, ${m.anonima ? 'sem identificação' : 'identificada'}).`,
        '',
        `Protocolo: ${m.protocolo}`,
        `Prazo para a resposta: ${DATA.format(m.prazo)}`,
        ...(atender ? ['', `Atenda no painel: ${atender}`] : []),
        '',
        'Por segurança, este e-mail não traz o nome nem o texto de quem escreveu.',
      ]);
    }
    default:
      return { ok: false, motivo: `Aviso ${dados.tipo} não é da Ouvidoria.` };
  }
}

// --- e-SIC ------------------------------------------------------------------------

function avisoDoEsic(dados: DadosDoAviso, p: PedidoDoAviso, contexto: ContextoDoAviso): Montagem {
  const link = consulta(contexto, '/e-sic/consulta', 'consulta do e-SIC');
  switch (dados.tipo) {
    case 'PEDIDO_RECEBIDO':
      return ao(p, contexto, `Pedido de informação recebido: ${p.protocolo}`, [
        `${contexto.orgao.nomeOficial} recebeu o seu pedido de acesso à informação.`,
        '',
        `Protocolo: ${p.protocolo}`,
        ...(dados.segredo ? [`Chave de consulta: ${dados.segredo}`] : []),
        `Prazo para a resposta: ${DATA.format(p.prazo)} (Lei 12.527/2011, art. 11; pode ser prorrogado uma vez por mais 10 dias, com justificativa)`,
        '',
        dados.segredo
          ? `Para acompanhar, abra ${link} e informe o protocolo e a chave. Guarde este e-mail: a chave não é enviada de novo, e só quem a tem abre o pedido.`
          : `Para acompanhar, abra ${link} e informe o protocolo e a chave que apareceu na tela.`,
      ]);
    case 'PEDIDO_PRORROGADO':
      return ao(p, contexto, `Prazo prorrogado: ${p.protocolo}`, [
        `O prazo para responder ao seu pedido ${p.protocolo} foi prorrogado até ${DATA.format(p.prazo)}.`,
        `A justificativa está na consulta: ${link}, com o protocolo e a chave de consulta.`,
      ]);
    case 'PEDIDO_RESPONDIDO':
      if (p.situacao !== 'RESPONDIDO') return { ok: false, motivo: 'O pedido não está respondido.' };
      return ao(p, contexto, `Pedido de informação respondido: ${p.protocolo}`, [
        `${contexto.orgao.nomeOficial} respondeu ao seu pedido ${p.protocolo}.`,
        `Leia a resposta em ${link}, com o protocolo e a chave de consulta.`,
        ...(p.limiteDoRecurso
          ? [
              '',
              `Se não concordar, você pode recorrer até ${DATA.format(p.limiteDoRecurso)}, na própria consulta (Lei 12.527/2011, art. 15).`,
            ]
          : []),
      ]);
    case 'RECURSO_RECEBIDO':
      if (!p.recurso) return { ok: false, motivo: 'O pedido não tem recurso.' };
      return ao(p, contexto, `Recurso recebido: ${p.protocolo}`, [
        `Recebemos o seu recurso no pedido ${p.protocolo}.`,
        `A autoridade superior decide até ${DATA.format(p.recurso.prazo)}, e a decisão aparece na consulta: ${link}.`,
      ]);
    case 'RECURSO_DECIDIDO':
      if (!p.recurso?.respondidoEm) return { ok: false, motivo: 'O recurso ainda não foi decidido.' };
      return ao(p, contexto, `Recurso decidido: ${p.protocolo}`, [
        `A autoridade superior decidiu o seu recurso no pedido ${p.protocolo}.`,
        `Leia a decisão em ${link}, com o protocolo e a chave de consulta.`,
      ]);
    case 'NOVO_PEDIDO': {
      const atender = noPainel(contexto, `/e-sic/${p.id}`);
      return aQuemAtende(dados, contexto, `Novo pedido no e-SIC: ${p.protocolo}`, [
        'Chegou pelo portal um pedido de acesso à informação.',
        '',
        `Protocolo: ${p.protocolo}`,
        `Prazo para a resposta: ${DATA.format(p.prazo)} (Lei 12.527/2011, art. 11)`,
        ...(atender ? ['', `Atenda no painel: ${atender}`] : []),
        '',
        'Por segurança, este e-mail não traz o nome nem o texto de quem pediu.',
      ]);
    }
    case 'NOVO_RECURSO': {
      if (!p.recurso) return { ok: false, motivo: 'O pedido não tem recurso.' };
      const decidir = noPainel(contexto, `/e-sic/${p.id}`);
      return aQuemAtende(dados, contexto, `Recurso no e-SIC: ${p.protocolo}`, [
        `O cidadão recorreu da resposta ao pedido ${p.protocolo}.`,
        `A decisão cabe à autoridade superior, até ${DATA.format(p.recurso.prazo)} (Lei 12.527/2011, art. 15).`,
        ...(decidir ? ['', `Decida no painel: ${decidir}`] : []),
      ]);
    }
    default:
      return { ok: false, motivo: `Aviso ${dados.tipo} não é do e-SIC.` };
  }
}

// --- LGPD (solicitações do titular) -----------------------------------------------

function avisoDaLgpd(dados: DadosDoAviso, s: SolicitacaoDoAviso, contexto: ContextoDoAviso): Montagem {
  const direito = DIREITO_DO_TITULAR[s.direito].rotulo;
  const link = consulta(contexto, '/privacidade/solicitacao/consulta', 'consulta da solicitação');
  switch (dados.tipo) {
    case 'SOLICITACAO_RECEBIDA':
      return ao(s, contexto, `Solicitação sobre seus dados recebida: ${s.protocolo}`, [
        `${contexto.orgao.nomeOficial} recebeu a sua solicitação sobre dados pessoais (${direito.toLowerCase()}).`,
        '',
        `Protocolo: ${s.protocolo}`,
        ...(dados.segredo ? [`Chave de consulta: ${dados.segredo}`] : []),
        `Prazo para a resposta: ${DATA.format(s.prazo)} (Lei 13.709/2018, art. 19)`,
        '',
        dados.segredo
          ? `Para acompanhar, abra ${link} e informe o protocolo e a chave. Guarde este e-mail: a chave não é enviada de novo, e só quem a tem abre a solicitação.`
          : `Para acompanhar, abra ${link} e informe o protocolo e a chave que apareceu na tela.`,
        '',
        'Antes de entregar dados pessoais, a equipe pode pedir que você confirme a sua identidade.',
      ]);
    case 'SOLICITACAO_RESPONDIDA':
      if (s.situacao !== 'RESPONDIDA') return { ok: false, motivo: 'A solicitação não está respondida.' };
      return ao(s, contexto, `Solicitação sobre seus dados respondida: ${s.protocolo}`, [
        `${contexto.orgao.nomeOficial} respondeu à sua solicitação ${s.protocolo}.`,
        `Leia a resposta em ${link}, com o protocolo e a chave de consulta.`,
        '',
        'Se não concordar, você pode peticionar à Autoridade Nacional de Proteção de Dados (Lei 13.709/2018, art. 18, § 1º).',
      ]);
    case 'NOVA_SOLICITACAO': {
      const atender = noPainel(contexto, `/lgpd/${s.id}`);
      return aQuemAtende(
        dados,
        contexto,
        `Nova solicitação do titular (LGPD): ${s.protocolo}`,
        [
          `Chegou pelo portal uma solicitação sobre dados pessoais (${direito.toLowerCase()}).`,
          '',
          `Protocolo: ${s.protocolo}`,
          `Prazo para a resposta: ${DATA.format(s.prazo)} (Lei 13.709/2018, art. 19)`,
          ...(atender ? ['', `Atenda no painel: ${atender}`] : []),
          '',
          'Por segurança, este e-mail não traz o nome nem o texto de quem pediu.',
        ],
        // O encarregado responde pelas comunicações dos titulares (art. 41, § 2º, I).
        [contexto.orgao.encarregadoEmail],
      );
    }
    default:
      return { ok: false, motivo: `Aviso ${dados.tipo} não é da LGPD.` };
  }
}

// --- Alerta de prazos -------------------------------------------------------------

const NOME_DO_MODULO: Record<ItemDoAlerta['modulo'], string> = {
  ouvidoria: 'Ouvidoria',
  esic: 'e-SIC',
  recurso: 'recurso no e-SIC',
  lgpd: 'LGPD',
};

const CAMINHO_NO_PAINEL: Record<ItemDoAlerta['modulo'], string> = {
  ouvidoria: '/ouvidoria',
  esic: '/e-sic',
  recurso: '/e-sic',
  lgpd: '/lgpd',
};

function quandoVence(item: ItemDoAlerta, hoje: Date): string {
  const dias = diasAte(item.prazo, hoje);
  const data = DATA.format(item.prazo);
  const verbo = item.modulo === 'recurso' ? 'decidir até' : dias < 0 ? 'venceu em' : 'vence em';
  if (dias < 0) return `${verbo} ${data}`;
  if (dias === 0) return `${verbo} ${data} (hoje)`;
  if (dias === 1) return `${verbo} ${data} (amanhã)`;
  return `${verbo} ${data} (em ${dias} dias)`;
}

function linhaDoItem(item: ItemDoAlerta, hoje: Date, contexto: ContextoDoAviso): string[] {
  const responsavel = item.responsavelNome ? ` Responsável: ${item.responsavelNome}.` : ' Sem responsável.';
  const link = noPainel(contexto, `${CAMINHO_NO_PAINEL[item.modulo]}/${item.id}`);
  return [`- ${item.protocolo} (${NOME_DO_MODULO[item.modulo]}): ${quandoVence(item, hoje)}.${responsavel}`, ...(link ? [`  ${link}`] : [])];
}

function plural(quantidade: number, singular: string, varios: string): string {
  return `${quantidade} ${quantidade === 1 ? singular : varios}`;
}

function avisoDePrazos(dados: DadosDoAviso, contexto: ContextoDoAviso): Montagem {
  const itens = dados.alerta?.itens ?? [];
  const hoje = dados.alerta?.hoje;
  if (!hoje || itens.length === 0) return { ok: false, motivo: 'Nenhum prazo a avisar.' };
  const vencidos = itens.filter((item) => diasAte(item.prazo, hoje) < 0);
  const vencendo = itens.filter((item) => diasAte(item.prazo, hoje) >= 0);
  const partes = [
    ...(vencidos.length ? [plural(vencidos.length, 'vencido', 'vencidos')] : []),
    ...(vencendo.length ? [`${plural(vencendo.length, 'vence', 'vencem')} em até ${DIAS_DE_ALERTA} dias`] : []),
  ];
  return aQuemAtende(dados, contexto, `Prazos do atendimento ao cidadão: ${partes.join(', ')}`, [
    'Bom dia. Estes atendimentos pedem atenção:',
    ...(vencidos.length ? ['', 'Com prazo vencido', ...vencidos.flatMap((item) => linhaDoItem(item, hoje, contexto))] : []),
    ...(vencendo.length
      ? ['', `Vencem em até ${DIAS_DE_ALERTA} dias`, ...vencendo.flatMap((item) => linhaDoItem(item, hoje, contexto))]
      : []),
    '',
    'Prazos da Lei 13.460/2017 (Ouvidoria), da Lei 12.527/2011 (e-SIC) e da Lei 13.709/2018 (LGPD), contados em dias corridos.',
  ]);
}

/** Aviso de contrato: sai como foi gravado (respaldo), assinado pela equipe WWS. */
function avisoDeContrato(aviso: AvisoDoContratoParaEnvio | null): Montagem {
  if (!aviso) return { ok: false, motivo: 'O registro do aviso não existe mais.' };
  if (aviso.destinatarios.length === 0) return { ok: false, motivo: 'Ninguém para receber: cadastre o gestor e o fiscal do contrato.' };
  return {
    ok: true,
    email: { para: aviso.destinatarios, assunto: aviso.assunto, texto: aviso.texto, responderPara: null, nomeDoRemetente: 'Equipe WWS' },
  };
}

/** O e-mail do aviso, ou por que não enviar (registro que sumiu, sem e-mail, ninguém para receber). */
export function montarAviso(dados: DadosDoAviso, contexto: ContextoDoAviso): Montagem {
  if (dados.tipo === 'ALERTA_DE_PRAZOS') return avisoDePrazos(dados, contexto);
  if (dados.tipo === 'AVISO_DE_CONTRATO') return avisoDeContrato(dados.avisoDoContrato ?? null);
  if (dados.manifestacao) return avisoDaOuvidoria(dados, dados.manifestacao, contexto);
  if (dados.pedido) return avisoDoEsic(dados, dados.pedido, contexto);
  if (dados.solicitacao) return avisoDaLgpd(dados, dados.solicitacao, contexto);
  return { ok: false, motivo: 'O registro do aviso não existe mais.' };
}
