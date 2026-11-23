'use server';

import { atualizarVereador, criarVereador, excluirVereador } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { guardarArquivo } from '@/lib/arquivos';
import { autorDaRequisicao } from '@/lib/autor';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { CAMPOS_DO_VEREADOR, ERROS_DO_VEREADOR, lerFormularioDeVereador } from '@/lib/vereadores';

/** O nome e a situação do vereador aparecem também na Mesa, nas comissões e no início. */
function revalidarVereadores(id: string | null) {
  revalidatePath('/vereadores');
  revalidatePath('/mesa-diretora');
  revalidatePath('/comissoes', 'layout');
  revalidatePath('/');
  if (id) revalidatePath(`/vereadores/${id}`);
}

/**
 * Cadastra (sem `id`) ou altera (com `id`) um vereador do órgão ativo. A foto enviada
 * agora substitui a atual; "remover" vale quando não veio outra. Se o resto do
 * formulário tiver erro, a foto já enviada volta nos valores: ninguém envia de novo.
 */
export async function salvarVereador(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();

  const remover = formData.get('removerFoto') === 'on';
  let foto = remover
    ? { fotoArquivoId: '', fotoChave: '' }
    : { fotoArquivoId: String(formData.get('fotoArquivoId') ?? ''), fotoChave: String(formData.get('fotoChave') ?? '') };
  // O aviso da foto do conteúdo migrado só volta ao formulário se ela continuar valendo.
  const fotoMigrada = () => (remover || foto.fotoArquivoId ? '' : String(formData.get('fotoMigrada') ?? ''));
  const valores = () => ({ ...valoresDoFormulario(formData, CAMPOS_DO_VEREADOR), ...foto, fotoMigrada: fotoMigrada() });

  const enviada = formData.get('foto');
  if (enviada instanceof File && enviada.size > 0) {
    const envio = await guardarArquivo(orgaoId, sessao.user.id, enviada, 'imagem');
    if (!envio.ok) return { erros: { foto: envio.mensagem }, valores: valores() };
    foto = { fotoArquivoId: envio.id, fotoChave: envio.chave };
  }

  // Com foto enviada (agora ou antes) ou removida, a do conteúdo migrado deixa de valer.
  const leitura = lerFormularioDeVereador(formData, foto.fotoArquivoId || null, remover || Boolean(foto.fotoArquivoId));
  if (!leitura.ok) return { erros: leitura.erros, valores: { ...leitura.valores, ...foto, fotoMigrada: fotoMigrada() } };

  const id = String(formData.get('id') ?? '') || null;
  const autor = await autorDaRequisicao(sessao);
  const resultado = id
    ? await atualizarVereador(orgaoId, autor, id, leitura.dados)
    : await criarVereador(orgaoId, autor, leitura.dados);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DO_VEREADOR[resultado.erro];
    return { erros: { [campo]: mensagem }, valores: valores() };
  }

  revalidarVereadores(id);
  if (!id) redirect(`/vereadores/${resultado.id}?criado=1`);
  return { mensagem: 'Alterações salvas.' };
}

export async function excluirVereadorDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  await excluirVereador(orgaoId, await autorDaRequisicao(sessao), String(formData.get('id') ?? ''));
  revalidarVereadores(null);
  redirect('/vereadores?excluido=1');
}
