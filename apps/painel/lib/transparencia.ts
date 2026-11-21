import { type CategoriaTransparencia, type DadosDoItemDeTransparencia, SECOES_DA_TRANSPARENCIA } from '@portal/db';
import { dataCivilDoCampo } from '@portal/ui';
import { z } from 'zod';
import { primeiroErroPorCampo, valoresDoFormulario } from './formulario';
import { campoDePublicacao } from './publicacao';
import { enderecoWebValido } from './validacao';

export const CAMPOS_DO_ITEM = ['categoria', 'titulo', 'descricao', 'url', 'referencia', 'data', 'ordem', 'publicado'] as const;

/** Seções na ordem da página de transparência. */
export const CATEGORIAS = Object.keys(SECOES_DA_TRANSPARENCIA) as [CategoriaTransparencia, ...CategoriaTransparencia[]];

export function categoriaDoParametro(valor: string | undefined): CategoriaTransparencia | null {
  return CATEGORIAS.find((categoria) => categoria === valor) ?? null;
}

const esquema = z.object({
  categoria: z.enum(CATEGORIAS, { error: 'Escolha a seção.' }),
  titulo: z
    .string()
    .trim()
    .min(3, { error: 'Escreva o título do item.' })
    .max(200, { error: 'O título pode ter até 200 caracteres.' }),
  descricao: z.string().trim().max(1000, { error: 'A descrição pode ter até mil caracteres.' }),
  url: z
    .string()
    .trim()
    .max(1000, { error: 'O endereço pode ter até mil caracteres.' })
    .refine((valor) => valor === '' || enderecoWebValido(valor), {
      error: 'Use o endereço completo, começando com https:// (ou http://).',
    }),
  referencia: z.string().trim().max(100, { error: 'A referência pode ter até 100 caracteres.' }),
  data: z.string().trim(),
  ordem: z
    .string()
    .trim()
    .regex(/^\d{0,4}$/, { error: 'Use um número de 0 a 9999.' }),
  publicado: campoDePublicacao,
});

export type LeituraDoItem =
  | { ok: true; dados: DadosDoItemDeTransparencia }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/**
 * Lê e valida o formulário. O item é um link (página de outro sistema ou arquivo
 * hospedado fora) ou um PDF enviado (`arquivoId`, da Server Action); com PDF, o link
 * não é gravado.
 */
export function lerFormularioDeItem(formData: FormData, arquivoId: string | null): LeituraDoItem {
  const valores = valoresDoFormulario(formData, CAMPOS_DO_ITEM);
  const resultado = esquema.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };
  const campos = resultado.data;

  if (!arquivoId && !campos.url) {
    return { ok: false, erros: { url: 'Informe o endereço do link ou envie um PDF.' }, valores };
  }
  let data: Date | null = null;
  if (campos.data) {
    data = dataCivilDoCampo(campos.data);
    if (!data) return { ok: false, erros: { data: 'Data inválida.' }, valores };
  }

  return {
    ok: true,
    dados: {
      categoria: campos.categoria,
      titulo: campos.titulo,
      descricao: campos.descricao || null,
      url: arquivoId ? null : campos.url,
      arquivoId,
      referencia: campos.referencia || null,
      data,
      ordem: campos.ordem ? Number(campos.ordem) : 0,
      publicado: campos.publicado === 'publicado',
    },
  };
}

export const ERROS_DO_ITEM = {
  'arquivo-inexistente': { campo: 'arquivo', mensagem: 'O PDF não foi encontrado. Envie de novo.' },
  'link-ou-arquivo': { campo: 'url', mensagem: 'Informe o endereço do link ou envie um PDF.' },
  'nao-encontrado': { campo: 'titulo', mensagem: 'Este item não existe mais (pode ter sido excluído).' },
} as const;
