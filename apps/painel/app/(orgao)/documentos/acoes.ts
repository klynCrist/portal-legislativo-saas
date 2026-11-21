'use server';

import { atualizarDocumento, criarDocumento, excluirDocumento } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { pdfDoFormulario } from '@/lib/arquivos';
import { autorDaRequisicao } from '@/lib/autor';
import { CAMPOS_DO_DOCUMENTO, ERROS_DO_DOCUMENTO, lerFormularioDeDocumento } from '@/lib/documentos';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/**
 * Cria (sem `id`) ou altera (com `id`) um documento do órgão ativo. O PDF enviado
 * agora substitui o atual; se o resto do formulário tiver erro, o PDF já enviado
 * volta nos valores: ninguém envia de novo.
 */
export async function salvarDocumento(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const { pdf, erro } = await pdfDoFormulario(formData, orgaoId, sessao.user.id);
  const valores = () => ({ ...valoresDoFormulario(formData, CAMPOS_DO_DOCUMENTO), ...pdf });
  if (erro) return { erros: { arquivo: erro }, valores: valores() };

  const leitura = lerFormularioDeDocumento(formData, pdf.arquivoId || null, new Date().getUTCFullYear());
  if (!leitura.ok) return { erros: leitura.erros, valores: { ...leitura.valores, ...pdf } };

  const id = String(formData.get('id') ?? '') || null;
  const autor = await autorDaRequisicao(sessao);
  const resultado = id
    ? await atualizarDocumento(orgaoId, autor, id, leitura.dados)
    : await criarDocumento(orgaoId, autor, leitura.dados);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DO_DOCUMENTO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores: valores() };
  }

  revalidatePath('/documentos');
  revalidatePath('/');
  if (!id) redirect(`/documentos/${resultado.id}?criado=1`);
  revalidatePath(`/documentos/${id}`);
  return { mensagem: 'Documento salvo.' };
}

export async function excluirDocumentoDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  await excluirDocumento(orgaoId, await autorDaRequisicao(sessao), String(formData.get('id') ?? ''));
  revalidatePath('/documentos');
  revalidatePath('/');
  redirect('/documentos?excluido=1');
}
