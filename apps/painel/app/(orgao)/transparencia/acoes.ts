'use server';

import { atualizarItemDeTransparencia, criarItemDeTransparencia, excluirItemDeTransparencia } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { pdfDoFormulario } from '@/lib/arquivos';
import { autorDaRequisicao } from '@/lib/autor';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { CAMPOS_DO_ITEM, ERROS_DO_ITEM, lerFormularioDeItem } from '@/lib/transparencia';

/**
 * Cria (sem `id`) ou altera (com `id`) um item de transparência do órgão ativo. O
 * item é um link ou um PDF; o PDF enviado volta nos valores se o resto tiver erro.
 */
export async function salvarItem(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const { pdf, erro } = await pdfDoFormulario(formData, orgaoId, sessao.user.id);
  const valores = () => ({ ...valoresDoFormulario(formData, CAMPOS_DO_ITEM), ...pdf });
  if (erro) return { erros: { arquivo: erro }, valores: valores() };

  const leitura = lerFormularioDeItem(formData, pdf.arquivoId || null);
  if (!leitura.ok) return { erros: leitura.erros, valores: { ...leitura.valores, ...pdf } };

  const id = String(formData.get('id') ?? '') || null;
  const autor = await autorDaRequisicao(sessao);
  const resultado = id
    ? await atualizarItemDeTransparencia(orgaoId, autor, id, leitura.dados)
    : await criarItemDeTransparencia(orgaoId, autor, leitura.dados);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DO_ITEM[resultado.erro];
    return { erros: { [campo]: mensagem }, valores: valores() };
  }

  revalidatePath('/transparencia');
  revalidatePath('/');
  if (!id) redirect(`/transparencia/${resultado.id}?criado=1`);
  revalidatePath(`/transparencia/${id}`);
  return { mensagem: 'Item salvo.' };
}

export async function excluirItemDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  await excluirItemDeTransparencia(orgaoId, await autorDaRequisicao(sessao), String(formData.get('id') ?? ''));
  revalidatePath('/transparencia');
  revalidatePath('/');
  redirect('/transparencia?excluido=1');
}
