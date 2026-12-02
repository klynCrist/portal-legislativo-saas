import {
  DECISAO_DA_SOLICITACAO,
  type DecisaoDaSolicitacao,
  DIAS_DE_ALERTA,
  DIREITO_DO_TITULAR,
  type DireitoDoTitular,
  type ErroDaSolicitacao,
  type PrazoDaSolicitacaoNaCaixa,
  type SituacaoDaSolicitacao,
  type SituacaoDaSolicitacaoNaCaixa,
} from '@portal/db';
import { type LeituraDaResposta, lerDecisaoEResposta } from './resposta';

export const SITUACOES_DA_SOLICITACAO_NA_CAIXA: readonly { valor: SituacaoDaSolicitacaoNaCaixa; rotulo: string }[] = [
  { valor: 'abertas', rotulo: 'Em aberto' },
  { valor: 'respondidas', rotulo: 'Respondidas' },
  { valor: 'todas', rotulo: 'Todas' },
];

/** Sem parâmetro (ou com um desconhecido), as em aberto: é o trabalho do dia. */
export function situacaoDaSolicitacaoDoParametro(valor: string | undefined): SituacaoDaSolicitacaoNaCaixa {
  return SITUACOES_DA_SOLICITACAO_NA_CAIXA.find((situacao) => situacao.valor === valor)?.valor ?? 'abertas';
}

export const PRAZOS_DA_SOLICITACAO_NA_CAIXA: readonly { valor: PrazoDaSolicitacaoNaCaixa; rotulo: string }[] = [
  { valor: 'vencidas', rotulo: 'Vencidas' },
  { valor: 'vencendo', rotulo: `Vencem em até ${DIAS_DE_ALERTA} dias` },
];

export function prazoDaSolicitacaoDoParametro(valor: string | undefined): PrazoDaSolicitacaoNaCaixa | null {
  return PRAZOS_DA_SOLICITACAO_NA_CAIXA.find((prazo) => prazo.valor === valor)?.valor ?? null;
}

const DIREITOS = Object.keys(DIREITO_DO_TITULAR) as DireitoDoTitular[];

export function direitoDoParametro(valor: string | undefined): DireitoDoTitular | null {
  return DIREITOS.find((direito) => direito === valor) ?? null;
}

/** Opções do formulário (vão por props: o formulário não importa o pacote do banco). */
export const DECISOES_DA_SOLICITACAO = (Object.keys(DECISAO_DA_SOLICITACAO) as DecisaoDaSolicitacao[]).map((valor) => ({
  valor,
  ...DECISAO_DA_SOLICITACAO[valor],
}));

const TOM_DA_SOLICITACAO = { RECEBIDA: 'azul', EM_ANALISE: 'ambar', RESPONDIDA: 'verde' } as const;

export function tomDaSolicitacao(situacao: SituacaoDaSolicitacao) {
  return TOM_DA_SOLICITACAO[situacao];
}

/** Resposta à solicitação: a decisão (art. 18, § 4º, e art. 19) e o texto que o titular lê. */
export function lerRespostaDaSolicitacao(formData: FormData): LeituraDaResposta<DecisaoDaSolicitacao> {
  return lerDecisaoEResposta(
    formData,
    DECISOES_DA_SOLICITACAO.map((d) => d.valor),
    'Escolha a resposta à solicitação.',
  );
}

/** Campo do formulário onde cada erro aparece, e a mensagem. */
export const ERROS_DA_SOLICITACAO: Record<ErroDaSolicitacao, { campo: string; mensagem: string }> = {
  'nao-encontrada': { campo: 'geral', mensagem: 'Esta solicitação não existe neste órgão.' },
  'ja-respondida': { campo: 'geral', mensagem: 'Esta solicitação já foi respondida (talvez por outra pessoa). Recarregue a página.' },
  'ja-em-analise': { campo: 'geral', mensagem: 'A análise já foi iniciada. Recarregue a página.' },
  'arquivo-inexistente': { campo: 'arquivo', mensagem: 'O PDF não foi encontrado. Envie de novo.' },
};
