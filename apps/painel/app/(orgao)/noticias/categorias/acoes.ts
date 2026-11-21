'use server';

import { excluirCategoria, salvarCategoria } from '@portal/db';
import { gerarSlug } from '@portal/ui';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { autorDaRequisicao } from '@/lib/autor';
import type { EstadoFormulario } from '@/lib/formulario';
import { exigirOrgaoAtivo } from '@/lib/sessao';

const nome = z.string().trim().min(2, { error: 'Escreva o nome da categoria.' }).max(60, { error: 'Até 60 caracteres.' });

/** Cria (sem `id`) ou renomeia (com `id`) uma categoria de notícias. */
export async function salvarCategoriaDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const digitado = String(formData.get('nome') ?? '');
  const lido = nome.safeParse(digitado);
  if (!lido.success) return { erros: { nome: lido.error.issues[0]?.message ?? 'Nome inválido.' }, valores: { nome: digitado } };
  const slug = gerarSlug(lido.data, 60);
  if (!slug) return { erros: { nome: 'O nome precisa ter letras ou números.' }, valores: { nome: digitado } };

  const id = String(formData.get('id') ?? '') || null;
  const resultado = await salvarCategoria(orgaoId, await autorDaRequisicao(sessao), { id, nome: lido.data, slug });
  if (!resultado.ok) {
    const mensagem = resultado.erro === 'slug-em-uso' ? 'Já existe uma categoria com esse nome.' : 'Essa categoria não existe mais.';
    return { erros: { nome: mensagem }, valores: { nome: digitado } };
  }
  revalidatePath('/noticias/categorias');
  revalidatePath('/noticias');
  return { mensagem: id ? 'Categoria renomeada.' : 'Categoria criada.' };
}

export async function excluirCategoriaDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  await excluirCategoria(orgaoId, await autorDaRequisicao(sessao), String(formData.get('id') ?? ''));
  revalidatePath('/noticias/categorias');
  revalidatePath('/noticias');
}
