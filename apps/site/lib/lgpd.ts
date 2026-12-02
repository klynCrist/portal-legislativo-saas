import type { DadosDaSolicitacao, DireitoDoTitular } from '@portal/db';
import { z } from 'zod';
import { emailValido, primeiroErroPorCampo, valoresDoFormulario } from './formulario';

export const CAMPOS_DA_SOLICITACAO = ['direito', 'nome', 'email', 'telefone', 'descricao', 'ciente'] as const;

/** Os direitos do formulário, na ordem do enum (a do art. 18). */
export const DIREITOS: readonly DireitoDoTitular[] = [
  'CONFIRMACAO_E_ACESSO',
  'CORRECAO',
  'ELIMINACAO',
  'PORTABILIDADE',
  'COMPARTILHAMENTO',
  'CONSENTIMENTO',
  'OPOSICAO',
];

const esquemaDaSolicitacao = z.object({
  direito: z.enum(DIREITOS as [DireitoDoTitular, ...DireitoDoTitular[]], { error: 'Escolha o que você quer pedir.' }),
  nome: z
    .string()
    .trim()
    .min(3, { error: 'Escreva o seu nome completo: com ele a Câmara localiza os seus dados.' })
    .max(120, { error: 'O nome pode ter até 120 caracteres.' }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(180, { error: 'O e-mail pode ter até 180 caracteres.' })
    .refine(emailValido, { error: 'Escreva um e-mail válido: é por ele que você recebe os avisos.' }),
  telefone: z.string().trim().max(40, { error: 'O telefone pode ter até 40 caracteres.' }),
  descricao: z
    .string()
    .trim()
    .min(10, { error: 'Conte que dados e que pedido (pelo menos 10 caracteres).' })
    .max(5000, { error: 'A descrição pode ter até 5 mil caracteres.' }),
  ciente: z.literal('on', { error: 'Marque que leu o aviso de privacidade.' }),
});

export type LeituraDaSolicitacao =
  | { ok: true; dados: Omit<DadosDaSolicitacao, 'ip'>; valores: Record<string, string> }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/** Lê e valida a solicitação do titular: o direito, a identificação mínima e o pedido. */
export function lerFormularioDeSolicitacao(formData: FormData): LeituraDaSolicitacao {
  const valores = valoresDoFormulario(formData, CAMPOS_DA_SOLICITACAO);
  const resultado = esquemaDaSolicitacao.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };
  const campos = resultado.data;
  return {
    ok: true,
    valores,
    dados: {
      direito: campos.direito,
      nome: campos.nome,
      email: campos.email,
      telefone: campos.telefone || null,
      descricao: campos.descricao,
    },
  };
}
