'use server';

import { excluirTipoDeDocumento, salvarTipoDeDocumento } from '@portal/db';
import { gerarSlug } from '@portal/ui';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { autorDaRequisicao } from '@/lib/autor';
import type { EstadoFormulario } from '@/lib/formulario';
import { exigirOrgaoAtivo } from '@/lib/sessao';

const nome = z.string().trim().min(2, { error: 'Escreva o nome do tipo.' }).max(60, { error: 'Até 60 caracteres.' });

const MENSAGENS = {
  'nome-em-uso': 'Já existe um tipo com esse nome.',
  'tipo-em-uso': 'Este tipo tem documentos.',
  'nao-encontrado': 'Este tipo não existe mais.',
} as const;

/** Cria (sem `id`) ou renomeia (com `id`) um tipo de documento. Renomear não muda o endereço. */
export async function salvarTipoDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const digitado = String(formData.get('nome') ?? '');
  const lido = nome.safeParse(digitado);
  if (!lido.success) return { erros: { nome: lido.error.issues[0]?.message ?? 'Nome inválido.' }, valores: { nome: digitado } };
  const slug = gerarSlug(lido.data, 60);
  if (!slug) return { erros: { nome: 'O nome precisa ter letras ou números.' }, valores: { nome: digitado } };

  const id = String(formData.get('id') ?? '') || null;
  const resultado = await salvarTipoDeDocumento(orgaoId, await autorDaRequisicao(sessao), { id, nome: lido.data, slug });
  if (!resultado.ok) return { erros: { nome: MENSAGENS[resultado.erro] }, valores: { nome: digitado } };
  revalidatePath('/documentos/tipos');
  revalidatePath('/documentos');
  return { mensagem: id ? 'Tipo renomeado.' : 'Tipo criado.' };
}

export async function excluirTipoDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  // Tipo com documentos não é excluído (a tela nem mostra o botão); aqui só se a lista estava desatualizada.
  await excluirTipoDeDocumento(orgaoId, await autorDaRequisicao(sessao), String(formData.get('id') ?? ''));
  revalidatePath('/documentos/tipos');
  revalidatePath('/documentos');
}
