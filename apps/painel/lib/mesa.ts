import type { DadosDoCargoNaMesa } from '@portal/db';
import { z } from 'zod';
import { primeiroErroPorCampo, valoresDoFormulario } from './formulario';

export const CAMPOS_DO_CARGO = ['vereadorId', 'cargo', 'mandato', 'ordem'] as const;

/** Sugestões para o campo "Cargo": cada regimento tem a sua composição, então o texto é livre. */
export const CARGOS_COMUNS = [
  'Presidente',
  'Vice-Presidente',
  '1º Vice-Presidente',
  '2º Vice-Presidente',
  '1º Secretário',
  '2º Secretário',
  '3º Secretário',
];

const esquema = z.object({
  vereadorId: z.string().trim(),
  cargo: z
    .string()
    .trim()
    .min(2, { error: 'Escreva o cargo (ex.: Presidente).' })
    .max(60, { error: 'O cargo pode ter até 60 caracteres.' }),
  mandato: z.string().trim().max(60, { error: 'O mandato pode ter até 60 caracteres.' }),
  // A partir de 0: o conteúdo migrado (e o seed) numera assim; só a ordem relativa importa.
  ordem: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, { error: 'Use um número de 0 a 99.' }),
});

export type LeituraDoCargo =
  | { ok: true; vereadorId: string; dados: DadosDoCargoNaMesa }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/** Lê o formulário de um cargo da Mesa. Ao incluir (`comVereador`), o vereador é obrigatório. */
export function lerFormularioDoCargo(formData: FormData, comVereador: boolean): LeituraDoCargo {
  const valores = valoresDoFormulario(formData, CAMPOS_DO_CARGO);
  const resultado = esquema.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };
  const campos = resultado.data;
  if (comVereador && !campos.vereadorId) return { ok: false, erros: { vereadorId: 'Escolha o vereador.' }, valores };

  return {
    ok: true,
    vereadorId: campos.vereadorId,
    dados: { cargo: campos.cargo, mandato: campos.mandato || null, ordem: Number(campos.ordem) },
  };
}

export const ERROS_DA_MESA = {
  'vereador-inexistente': { campo: 'vereadorId', mensagem: 'Esse vereador não existe mais. Escolha outro.' },
  'fora-do-mandato': { campo: 'vereadorId', mensagem: 'Esse vereador está fora do mandato: não aparece no portal.' },
  'ja-na-mesa': { campo: 'vereadorId', mensagem: 'Esse vereador já tem um cargo na Mesa. Altere o cargo dele na lista.' },
  'nao-encontrado': { campo: 'cargo', mensagem: 'Este cargo não existe mais (pode ter sido tirado da Mesa).' },
} as const;
