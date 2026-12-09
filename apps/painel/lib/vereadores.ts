import type { DadosDoVereador, SituacaoDoVereador } from '@portal/db';
import { gerarSlug, SLUG_DE_CONTEUDO } from '@portal/ui';
import { z } from 'zod';
import { primeiroErroPorCampo, valoresDoFormulario } from './formulario';
import { campoDeTextoRico } from './texto-rico';
import { emailValido, telefoneValido } from './validacao';

export const CAMPOS_DO_VEREADOR = ['nome', 'slug', 'partido', 'biografia', 'email', 'telefone', 'gabinete', 'ativo', 'ordem'] as const;

export const SITUACOES_DO_VEREADOR: readonly { valor: SituacaoDoVereador; rotulo: string }[] = [
  { valor: 'em-exercicio', rotulo: 'Em exercício' },
  { valor: 'fora-do-mandato', rotulo: 'Fora do mandato' },
  { valor: 'todos', rotulo: 'Todos' },
];

/** Filtro da lista: sem parâmetro (ou com um desconhecido), os em exercício. */
export function situacaoDoVereadorDoParametro(valor: string | undefined): SituacaoDoVereador {
  return SITUACOES_DO_VEREADOR.find((situacao) => situacao.valor === valor)?.valor ?? 'em-exercicio';
}

const esquema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, { error: 'Escreva o nome parlamentar.' })
    .max(120, { error: 'O nome pode ter até 120 caracteres.' }),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(120, { error: 'O endereço pode ter até 120 caracteres.' })
    .refine((valor) => valor === '' || SLUG_DE_CONTEUDO.test(valor), {
      error: 'Use só letras minúsculas sem acento, números e hífen (ex.: maria-silva).',
    }),
  partido: z.string().trim().max(40, { error: 'O partido pode ter até 40 caracteres.' }),
  biografia: campoDeTextoRico({ maximo: 10_000, nome: 'A biografia' }),
  email: z
    .string()
    .trim()
    .max(120, { error: 'O e-mail pode ter até 120 caracteres.' })
    .refine((valor) => valor === '' || emailValido(valor), { error: 'E-mail inválido.' }),
  telefone: z
    .string()
    .trim()
    .max(40, { error: 'O telefone pode ter até 40 caracteres.' })
    .refine((valor) => valor === '' || telefoneValido(valor), { error: 'Use o telefone com DDD, ex.: (65) 3000-0001.' }),
  gabinete: z.string().trim().max(120, { error: 'O gabinete pode ter até 120 caracteres.' }),
  ativo: z.enum(['sim', 'nao'], { error: 'Escolha a situação.' }),
  ordem: z
    .string()
    .trim()
    .regex(/^\d{0,4}$/, { error: 'Use um número de 0 a 9999.' }),
});

export type LeituraDoVereador =
  | { ok: true; dados: DadosDoVereador }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/**
 * Lê e valida o formulário. O endereço vem do nome quando fica em branco. A foto vem
 * da Server Action (enviada agora, mantida ou removida); `apagarFotoMigrada` tira a
 * foto do conteúdo migrado, que não vale mais quando há outra ou quando se remove.
 */
export function lerFormularioDeVereador(formData: FormData, fotoArquivoId: string | null, apagarFotoMigrada = false): LeituraDoVereador {
  const valores = valoresDoFormulario(formData, CAMPOS_DO_VEREADOR);
  const resultado = esquema.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };
  const campos = resultado.data;

  const slug = campos.slug || gerarSlug(campos.nome);
  if (!slug) return { ok: false, erros: { nome: 'O nome precisa ter letras ou números.' }, valores };

  return {
    ok: true,
    dados: {
      nome: campos.nome,
      slug,
      partido: campos.partido || null,
      biografia: campos.biografia || null,
      email: campos.email || null,
      telefone: campos.telefone || null,
      gabinete: campos.gabinete || null,
      fotoArquivoId,
      ...(apagarFotoMigrada ? { fotoUrl: null } : {}),
      ativo: campos.ativo === 'sim',
      ordem: Number(campos.ordem || 0),
    },
  };
}

export const ERROS_DO_VEREADOR = {
  'slug-em-uso': { campo: 'slug', mensagem: 'Já existe um vereador com esse endereço. Mude o endereço.' },
  'foto-inexistente': { campo: 'foto', mensagem: 'A foto não foi encontrada. Envie de novo.' },
  'nao-encontrado': { campo: 'nome', mensagem: 'Este vereador não existe mais (pode ter sido excluído).' },
} as const;
