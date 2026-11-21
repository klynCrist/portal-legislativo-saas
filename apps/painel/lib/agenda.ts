import type { DadosDoEvento, PeriodoDaAgenda } from '@portal/db';
import { instanteNoFuso } from '@portal/ui';
import { z } from 'zod';
import { primeiroErroPorCampo, valoresDoFormulario } from './formulario';
import { campoDePublicacao } from './publicacao';
import { enderecoWebValido } from './validacao';

export const CAMPOS_DO_EVENTO = ['titulo', 'tipo', 'descricao', 'inicio', 'fim', 'local', 'linkTransmissao', 'publicado'] as const;

export const PERIODOS: readonly { valor: PeriodoDaAgenda; rotulo: string }[] = [
  { valor: 'proximos', rotulo: 'Próximos e de hoje' },
  { valor: 'passados', rotulo: 'Passados' },
  { valor: 'todos', rotulo: 'Todos' },
];

export function periodoDoParametro(valor: string | undefined): PeriodoDaAgenda {
  return PERIODOS.find((periodo) => periodo.valor === valor)?.valor ?? 'proximos';
}

/** Sugestões para o campo "Tipo", além dos que o órgão já usou. */
export const TIPOS_DE_EVENTO_COMUNS = [
  'Sessão Ordinária',
  'Sessão Extraordinária',
  'Sessão Solene',
  'Audiência Pública',
  'Reunião de Comissão',
];

const esquema = z.object({
  titulo: z
    .string()
    .trim()
    .min(3, { error: 'Escreva o título do evento.' })
    .max(200, { error: 'O título pode ter até 200 caracteres.' }),
  tipo: z.string().trim().max(60, { error: 'O tipo pode ter até 60 caracteres.' }),
  descricao: z.string().trim().max(5000, { error: 'A descrição pode ter até 5 mil caracteres.' }),
  inicio: z.string().trim().min(1, { error: 'Informe a data e a hora de início.' }),
  fim: z.string().trim(),
  local: z.string().trim().max(200, { error: 'O local pode ter até 200 caracteres.' }),
  linkTransmissao: z
    .string()
    .trim()
    .max(500, { error: 'O endereço pode ter até 500 caracteres.' })
    .refine((valor) => valor === '' || enderecoWebValido(valor, true), {
      error: 'Use o endereço completo da transmissão, começando com https://',
    }),
  publicado: campoDePublicacao,
});

export type LeituraDoEvento =
  | { ok: true; dados: DadosDoEvento }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/** Lê e valida o formulário. Início e término são a hora local do órgão. */
export function lerFormularioDeEvento(formData: FormData, fuso: string): LeituraDoEvento {
  const valores = valoresDoFormulario(formData, CAMPOS_DO_EVENTO);
  const resultado = esquema.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };
  const campos = resultado.data;

  const inicio = instanteNoFuso(campos.inicio, fuso);
  if (!inicio) return { ok: false, erros: { inicio: 'Data e hora inválidas.' }, valores };
  let fim: Date | null = null;
  if (campos.fim) {
    fim = instanteNoFuso(campos.fim, fuso);
    if (!fim) return { ok: false, erros: { fim: 'Data e hora inválidas.' }, valores };
    if (fim < inicio) return { ok: false, erros: { fim: 'O término precisa ser depois do início.' }, valores };
  }

  return {
    ok: true,
    dados: {
      titulo: campos.titulo,
      tipo: campos.tipo || null,
      descricao: campos.descricao || null,
      inicio,
      fim,
      local: campos.local || null,
      linkTransmissao: campos.linkTransmissao || null,
      publicado: campos.publicado === 'publicado',
    },
  };
}

export const ERROS_DO_EVENTO = {
  'nao-encontrado': { campo: 'titulo', mensagem: 'Este evento não existe mais (pode ter sido excluído).' },
} as const;
