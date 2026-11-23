import type { DadosDoPedido } from '@portal/db';
import { z } from 'zod';
import { emailValido, primeiroErroPorCampo, valoresDoFormulario } from './formulario';

export const CAMPOS_DO_PEDIDO = ['nome', 'email', 'telefone', 'pedido', 'ciente'] as const;

const esquemaDoPedido = z.object({
  nome: z
    .string()
    .trim()
    .min(3, { error: 'Escreva o seu nome (a Lei de Acesso à Informação pede a identificação).' })
    .max(120, { error: 'O nome pode ter até 120 caracteres.' }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(180, { error: 'O e-mail pode ter até 180 caracteres.' })
    .refine(emailValido, { error: 'Escreva um e-mail válido: é por ele que a Câmara pode falar com você.' }),
  telefone: z.string().trim().max(40, { error: 'O telefone pode ter até 40 caracteres.' }),
  pedido: z
    .string()
    .trim()
    .min(10, { error: 'Diga qual informação você quer (pelo menos 10 caracteres).' })
    .max(10_000, { error: 'O pedido pode ter até 10 mil caracteres.' }),
  ciente: z.literal('on', { error: 'Marque que leu o aviso de privacidade.' }),
});

export type LeituraDoPedido =
  | { ok: true; dados: Omit<DadosDoPedido, 'ip'>; valores: Record<string, string> }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/**
 * Lê e valida o pedido. Pede a identificação (LAI, art. 10), mas nunca o motivo: a lei
 * proíbe exigir por que a pessoa quer a informação (§ 3º).
 */
export function lerFormularioDePedido(formData: FormData): LeituraDoPedido {
  const valores = valoresDoFormulario(formData, CAMPOS_DO_PEDIDO);
  const resultado = esquemaDoPedido.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };
  const campos = resultado.data;
  return {
    ok: true,
    valores,
    dados: { nome: campos.nome, email: campos.email, telefone: campos.telefone || null, pedido: campos.pedido },
  };
}

const razoes = z
  .string()
  .trim()
  .min(10, { error: 'Explique por que você recorre (pelo menos 10 caracteres).' })
  .max(5000, { error: 'As razões podem ter até 5 mil caracteres.' });

/** As razões do recurso; com erro, a mensagem para o campo. */
export function lerRazoesDoRecurso(formData: FormData): { ok: true; razoes: string } | { ok: false; erro: string; razoes: string } {
  const { razoes: texto } = valoresDoFormulario(formData, ['razoes']);
  const resultado = razoes.safeParse(texto);
  return resultado.success
    ? { ok: true, razoes: resultado.data }
    : { ok: false, erro: resultado.error.issues[0]?.message ?? 'Texto inválido.', razoes: texto };
}
