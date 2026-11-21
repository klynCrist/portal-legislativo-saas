import type { DadosDoDocumento } from '@portal/db';
import { dataCivilDoCampo } from '@portal/ui';
import { z } from 'zod';
import { primeiroErroPorCampo, valoresDoFormulario } from './formulario';
import { campoDePublicacao } from './publicacao';
import { enderecoWebValido } from './validacao';

export const CAMPOS_DO_DOCUMENTO = [
  'tipoId',
  'numero',
  'ano',
  'ementa',
  'data',
  'autoria',
  'situacao',
  'arquivoUrl',
  'publicado',
] as const;

/** Sugestões para o campo "Situação" (texto livre: cada Câmara tem as suas). */
export const SITUACOES_COMUNS = [
  'Em tramitação',
  'Aprovado',
  'Rejeitado',
  'Arquivado',
  'Retirado',
  'Sancionada',
  'Promulgada',
  'Vetado',
];

const esquema = z.object({
  tipoId: z.string().trim().min(1, { error: 'Escolha o tipo do documento.' }),
  numero: z.string().trim().regex(/^\d{1,7}$/, { error: 'Use só números (ex.: 12).' }),
  ano: z.string().trim().regex(/^\d{4}$/, { error: 'Use o ano com 4 dígitos (ex.: 2026).' }),
  ementa: z
    .string()
    .trim()
    .min(5, { error: 'Escreva a ementa (o resumo do que o documento trata).' })
    .max(2000, { error: 'A ementa pode ter até 2 mil caracteres.' }),
  data: z.string().trim().min(1, { error: 'Informe a data do documento.' }),
  autoria: z.string().trim().max(200, { error: 'A autoria pode ter até 200 caracteres.' }),
  situacao: z.string().trim().max(100, { error: 'A situação pode ter até 100 caracteres.' }),
  arquivoUrl: z
    .string()
    .trim()
    .max(1000, { error: 'O endereço pode ter até mil caracteres.' })
    .refine((valor) => valor === '' || enderecoWebValido(valor), {
      error: 'Use o endereço completo, começando com https:// (ou http://).',
    }),
  publicado: campoDePublicacao,
});

export type LeituraDoDocumento =
  | { ok: true; dados: DadosDoDocumento }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/**
 * Lê e valida o formulário. `arquivoId` vem da Server Action (PDF enviado agora,
 * mantido ou removido); com PDF, o link externo não é gravado.
 */
export function lerFormularioDeDocumento(formData: FormData, arquivoId: string | null, anoAtual: number): LeituraDoDocumento {
  const valores = valoresDoFormulario(formData, CAMPOS_DO_DOCUMENTO);
  const resultado = esquema.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };
  const campos = resultado.data;

  const numero = Number(campos.numero);
  if (numero < 1) return { ok: false, erros: { numero: 'O número começa em 1.' }, valores };
  const ano = Number(campos.ano);
  if (ano < 1800 || ano > anoAtual + 1) return { ok: false, erros: { ano: `Use um ano entre 1800 e ${anoAtual + 1}.` }, valores };
  const data = dataCivilDoCampo(campos.data);
  if (!data) return { ok: false, erros: { data: 'Data inválida.' }, valores };

  return {
    ok: true,
    dados: {
      tipoId: campos.tipoId,
      numero,
      ano,
      ementa: campos.ementa,
      data,
      autoria: campos.autoria || null,
      situacao: campos.situacao || null,
      arquivoId,
      arquivoUrl: arquivoId ? null : campos.arquivoUrl || null,
      publicado: campos.publicado === 'publicado',
    },
  };
}

export const ERROS_DO_DOCUMENTO = {
  'tipo-inexistente': { campo: 'tipoId', mensagem: 'Esse tipo não existe mais. Escolha outro.' },
  'numero-em-uso': { campo: 'numero', mensagem: 'Já existe um documento desse tipo com esse número e ano.' },
  'arquivo-inexistente': { campo: 'arquivo', mensagem: 'O PDF não foi encontrado. Envie de novo.' },
  'nao-encontrado': { campo: 'ementa', mensagem: 'Este documento não existe mais (pode ter sido excluído).' },
} as const;
