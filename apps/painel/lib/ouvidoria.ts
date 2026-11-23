import {
  DIAS_DE_ALERTA,
  type ErroDaOuvidoria,
  type PrazoNaCaixa,
  type SituacaoManifestacao,
  type SituacaoNaCaixa,
  TIPO_DE_MANIFESTACAO,
  type TipoManifestacao,
} from '@portal/db';
import { diasAte } from '@portal/ui';
import { z } from 'zod';
import { valoresDoFormulario } from './formulario';

export const SITUACOES_NA_CAIXA: readonly { valor: SituacaoNaCaixa; rotulo: string }[] = [
  { valor: 'abertas', rotulo: 'Em aberto' },
  { valor: 'respondidas', rotulo: 'Respondidas' },
  { valor: 'arquivadas', rotulo: 'Arquivadas' },
  { valor: 'todas', rotulo: 'Todas' },
];

/** Sem parâmetro (ou com um desconhecido), as em aberto: é o trabalho do dia. */
export function situacaoNaCaixaDoParametro(valor: string | undefined): SituacaoNaCaixa {
  return SITUACOES_NA_CAIXA.find((situacao) => situacao.valor === valor)?.valor ?? 'abertas';
}

export const PRAZOS_NA_CAIXA: readonly { valor: PrazoNaCaixa; rotulo: string }[] = [
  { valor: 'vencidas', rotulo: 'Vencidas' },
  { valor: 'vencendo', rotulo: `Vencem em até ${DIAS_DE_ALERTA} dias` },
];

export function prazoNaCaixaDoParametro(valor: string | undefined): PrazoNaCaixa | null {
  return PRAZOS_NA_CAIXA.find((prazo) => prazo.valor === valor)?.valor ?? null;
}

export const TIPOS_DE_MANIFESTACAO = (Object.keys(TIPO_DE_MANIFESTACAO) as TipoManifestacao[]).map((valor) => ({
  valor,
  rotulo: TIPO_DE_MANIFESTACAO[valor].rotulo,
}));

export function tipoDoParametro(valor: string | undefined): TipoManifestacao | null {
  return TIPOS_DE_MANIFESTACAO.find((tipo) => tipo.valor === valor)?.valor ?? null;
}

const TOM_DA_SITUACAO = { RECEBIDA: 'azul', EM_ANALISE: 'ambar', RESPONDIDA: 'verde', ARQUIVADA: 'cinza' } as const;

export function tomDaSituacao(situacao: SituacaoManifestacao) {
  return TOM_DA_SITUACAO[situacao];
}

/** "Vencida há 3 dias", "Vence hoje", "Faltam 12 dias", com o tom da etiqueta. `hoje` no fuso do órgão. */
export function situacaoDoPrazo(prazo: Date, hoje: Date): { texto: string; tom: 'vermelho' | 'ambar' | 'cinza' } {
  const dias = diasAte(prazo, hoje);
  if (dias < 0) return { texto: `Vencida há ${-dias} ${dias === -1 ? 'dia' : 'dias'}`, tom: 'vermelho' };
  if (dias === 0) return { texto: 'Vence hoje', tom: 'ambar' };
  if (dias === 1) return { texto: 'Vence amanhã', tom: 'ambar' };
  return { texto: `Faltam ${dias} dias`, tom: dias <= DIAS_DE_ALERTA ? 'ambar' : 'cinza' };
}

export type LeituraDoTexto = { ok: true; texto: string } | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/** Resposta, motivo do arquivamento ou justificativa da prorrogação: texto que o cidadão vai ler. */
export function lerTextoDoAtendimento(formData: FormData, campo: string, minimo: number, maximo: number, nome: string): LeituraDoTexto {
  const valores = valoresDoFormulario(formData, [campo]);
  const resultado = z
    .string()
    .trim()
    .min(minimo, { error: `Escreva ${nome} com pelo menos ${minimo} caracteres.` })
    .max(maximo, { error: `${nome.charAt(0).toUpperCase()}${nome.slice(1)} pode ter até ${maximo.toLocaleString('pt-BR')} caracteres.` })
    .safeParse(valores[campo]);
  return resultado.success
    ? { ok: true, texto: resultado.data }
    : { ok: false, erros: { [campo]: resultado.error.issues[0]?.message ?? 'Texto inválido.' }, valores };
}

export const ERROS_DA_OUVIDORIA: Record<ErroDaOuvidoria, string> = {
  'nao-encontrada': 'Esta manifestação não existe neste órgão.',
  'ja-concluida': 'Esta manifestação já foi concluída (talvez por outra pessoa). Recarregue a página.',
  'ja-em-analise': 'A análise já foi iniciada. Recarregue a página.',
  'ja-prorrogada': 'O prazo já foi prorrogado uma vez, e a lei permite só uma (Lei 13.460, art. 16).',
};
