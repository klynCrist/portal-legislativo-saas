import { z } from 'zod';
import { valoresDoFormulario } from './formulario';

export type LeituraDaResposta<D extends string> =
  | { ok: true; decisao: D; resposta: string; valores: Record<string, string> }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/**
 * Decisão (uma das opções) e o texto que o cidadão lê, com pelo menos 10 caracteres:
 * resposta ao pedido e decisão do recurso no e-SIC, resposta à solicitação do titular.
 */
export function lerDecisaoEResposta<D extends string>(formData: FormData, decisoes: readonly D[], faltaDecisao: string): LeituraDaResposta<D> {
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
