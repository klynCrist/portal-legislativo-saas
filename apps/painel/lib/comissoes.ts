import { type DadosDaComissao, FUNCAO_NA_COMISSAO, type FuncaoComissao } from '@portal/db';
import { gerarSlug } from '@portal/ui';
import { z } from 'zod';
import { primeiroErroPorCampo, valoresDoFormulario } from './formulario';

export const CAMPOS_DA_COMISSAO = ['nome', 'descricao', 'ativa', 'ordem'] as const;

/** Funções na ordem do portal (presidente, vice, relator, membro), para o `<select>` (vai por props ao formulário). */
export const FUNCOES = (Object.keys(FUNCAO_NA_COMISSAO) as FuncaoComissao[]).map((valor) => ({
  valor,
  rotulo: FUNCAO_NA_COMISSAO[valor],
}));

export function funcaoDoFormulario(valor: FormDataEntryValue | null): FuncaoComissao | null {
  return FUNCOES.find((funcao) => funcao.valor === valor)?.valor ?? null;
}

const esquema = z.object({
  nome: z
    .string()
    .trim()
    .min(3, { error: 'Escreva o nome da comissão.' })
    .max(120, { error: 'O nome pode ter até 120 caracteres.' }),
  descricao: z.string().trim().max(1000, { error: 'A descrição pode ter até mil caracteres.' }),
  ativa: z.enum(['sim', 'nao'], { error: 'Escolha a situação.' }),
  ordem: z
    .string()
    .trim()
    .regex(/^\d{0,4}$/, { error: 'Use um número de 0 a 9999.' }),
});

export type LeituraDaComissao =
  | { ok: true; dados: DadosDaComissao; slug: string }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/** Lê e valida o formulário. O `slug` (só usado na criação) sai do nome. */
export function lerFormularioDeComissao(formData: FormData): LeituraDaComissao {
  const valores = valoresDoFormulario(formData, CAMPOS_DA_COMISSAO);
  const resultado = esquema.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };
  const campos = resultado.data;
  const slug = gerarSlug(campos.nome, 80);
  if (!slug) return { ok: false, erros: { nome: 'O nome precisa ter letras ou números.' }, valores };

  return {
    ok: true,
    slug,
    dados: {
      nome: campos.nome,
      descricao: campos.descricao || null,
      ativa: campos.ativa === 'sim',
      ordem: Number(campos.ordem || 0),
    },
  };
}

export const ERROS_DA_COMISSAO = {
  'nome-em-uso': { campo: 'nome', mensagem: 'Já existe uma comissão com esse nome.' },
  'nao-encontrada': { campo: 'nome', mensagem: 'Esta comissão não existe mais (pode ter sido excluída).' },
} as const;

export const ERROS_DO_MEMBRO = {
  'comissao-inexistente': { campo: 'vereadorId', mensagem: 'Esta comissão não existe mais (pode ter sido excluída).' },
  'vereador-inexistente': { campo: 'vereadorId', mensagem: 'Esse vereador não existe mais. Escolha outro.' },
  'fora-do-mandato': { campo: 'vereadorId', mensagem: 'Esse vereador está fora do mandato: não aparece no portal.' },
  'ja-na-comissao': { campo: 'vereadorId', mensagem: 'Esse vereador já é membro. Mude a função dele na lista.' },
  'nao-encontrado': { campo: 'funcao', mensagem: 'Esse vereador não é mais membro desta comissão.' },
} as const;
