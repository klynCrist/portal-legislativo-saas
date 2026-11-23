import {
  DECISAO_DO_PEDIDO,
  DECISAO_DO_RECURSO,
  type DecisaoDoPedido,
  type DecisaoDoRecurso,
  DIAS_DE_ALERTA,
  type ErroDoPedido,
  type PrazoDoPedidoNaCaixa,
  type SituacaoDoPedido,
  type SituacaoDoPedidoNaCaixa,
} from '@portal/db';
import { z } from 'zod';
import { valoresDoFormulario } from './formulario';

export const SITUACOES_DO_PEDIDO_NA_CAIXA: readonly { valor: SituacaoDoPedidoNaCaixa; rotulo: string }[] = [
  { valor: 'abertos', rotulo: 'Em aberto' },
  { valor: 'em-recurso', rotulo: 'Com recurso a decidir' },
  { valor: 'respondidos', rotulo: 'Respondidos' },
  { valor: 'todos', rotulo: 'Todos' },
];

/** Sem parâmetro (ou com um desconhecido), os em aberto: é o trabalho do dia. */
export function situacaoDoPedidoDoParametro(valor: string | undefined): SituacaoDoPedidoNaCaixa {
  return SITUACOES_DO_PEDIDO_NA_CAIXA.find((situacao) => situacao.valor === valor)?.valor ?? 'abertos';
}

export const PRAZOS_DO_PEDIDO_NA_CAIXA: readonly { valor: PrazoDoPedidoNaCaixa; rotulo: string }[] = [
  { valor: 'vencidos', rotulo: 'Vencidos' },
  { valor: 'vencendo', rotulo: `Vencem em até ${DIAS_DE_ALERTA} dias` },
];

export function prazoDoPedidoDoParametro(valor: string | undefined): PrazoDoPedidoNaCaixa | null {
  return PRAZOS_DO_PEDIDO_NA_CAIXA.find((prazo) => prazo.valor === valor)?.valor ?? null;
}

/** Opções do formulário (vão por props: o formulário não importa o pacote do banco). */
export const DECISOES_DO_PEDIDO = (Object.keys(DECISAO_DO_PEDIDO) as DecisaoDoPedido[]).map((valor) => ({ valor, ...DECISAO_DO_PEDIDO[valor] }));
export const DECISOES_DO_RECURSO = (Object.keys(DECISAO_DO_RECURSO) as DecisaoDoRecurso[]).map((valor) => ({
  valor,
  ...DECISAO_DO_RECURSO[valor],
}));

const TOM_DO_PEDIDO = { RECEBIDO: 'azul', EM_ANALISE: 'ambar', RESPONDIDO: 'verde' } as const;

export function tomDoPedido(situacao: SituacaoDoPedido) {
  return TOM_DO_PEDIDO[situacao];
}

export type LeituraDaResposta<D extends string> =
  | { ok: true; decisao: D; resposta: string; valores: Record<string, string> }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

function lerDecisaoEResposta<D extends string>(formData: FormData, decisoes: readonly D[], faltaDecisao: string): LeituraDaResposta<D> {
  const valores = valoresDoFormulario(formData, ['decisao', 'resposta']);
  const erros: Record<string, string> = {};
  const decisao = decisoes.find((opcao) => opcao === valores.decisao);
  if (!decisao) erros.decisao = faltaDecisao;
  const resposta = z
    .string()
    .trim()
    .min(10, { error: 'Escreva a resposta com pelo menos 10 caracteres.' })
    .max(10_000, { error: 'A resposta pode ter até 10 mil caracteres.' })
    .safeParse(valores.resposta);
  if (!resposta.success) erros.resposta = resposta.error.issues[0]?.message ?? 'Texto inválido.';
  if (!decisao || !resposta.success) return { ok: false, erros, valores };
  return { ok: true, decisao, resposta: resposta.data, valores };
}

/** Resposta ao pedido: a decisão (LAI, art. 11) e o texto que o cidadão lê. */
export function lerRespostaDoPedido(formData: FormData): LeituraDaResposta<DecisaoDoPedido> {
  return lerDecisaoEResposta(formData, DECISOES_DO_PEDIDO.map((d) => d.valor), 'Escolha a resposta ao pedido.');
}

/** Decisão do recurso pela autoridade superior e o texto que o cidadão lê. */
export function lerDecisaoDoRecurso(formData: FormData): LeituraDaResposta<DecisaoDoRecurso> {
  return lerDecisaoEResposta(formData, DECISOES_DO_RECURSO.map((d) => d.valor), 'Escolha a decisão do recurso.');
}

/** Campo do formulário onde cada erro aparece, e a mensagem. */
export const ERROS_DO_PEDIDO: Record<ErroDoPedido, { campo: string; mensagem: string }> = {
  'nao-encontrado': { campo: 'geral', mensagem: 'Este pedido não existe neste órgão.' },
  'ja-respondido': { campo: 'geral', mensagem: 'Este pedido já foi respondido (talvez por outra pessoa). Recarregue a página.' },
  'ja-em-analise': { campo: 'geral', mensagem: 'A análise já foi iniciada. Recarregue a página.' },
  'ja-prorrogado': { campo: 'geral', mensagem: 'O prazo já foi prorrogado uma vez, e a lei permite só uma (Lei 12.527, art. 11, § 2º).' },
  'arquivo-inexistente': { campo: 'arquivo', mensagem: 'O PDF não foi encontrado. Envie de novo.' },
  'sem-recurso': { campo: 'geral', mensagem: 'Este pedido não tem recurso.' },
  'recurso-ja-decidido': { campo: 'geral', mensagem: 'O recurso já foi decidido (talvez por outra pessoa). Recarregue a página.' },
};
