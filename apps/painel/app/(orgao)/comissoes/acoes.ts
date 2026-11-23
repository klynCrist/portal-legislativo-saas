'use server';

import {
  alterarFuncaoNaComissao,
  atualizarComissao,
  criarComissao,
  excluirComissao,
  incluirNaComissao,
  tirarDaComissao,
} from '@portal/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { autorDaRequisicao } from '@/lib/autor';
import { CAMPOS_DA_COMISSAO, ERROS_DA_COMISSAO, ERROS_DO_MEMBRO, funcaoDoFormulario, lerFormularioDeComissao } from '@/lib/comissoes';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** As comissões aparecem também na página de cada vereador e no início. */
function revalidarComissoes(id: string | null) {
  revalidatePath('/comissoes');
  if (id) revalidatePath(`/comissoes/${id}`);
  revalidatePath('/vereadores', 'layout');
  revalidatePath('/');
}

/** Cria (sem `id`) ou altera (com `id`) uma comissão do órgão ativo. */
export async function salvarComissao(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const leitura = lerFormularioDeComissao(formData);
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const id = String(formData.get('id') ?? '') || null;
  const autor = await autorDaRequisicao(sessao);
  const resultado = id
    ? await atualizarComissao(orgaoId, autor, id, leitura.dados)
    : await criarComissao(orgaoId, autor, { ...leitura.dados, slug: leitura.slug });
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DA_COMISSAO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores: valoresDoFormulario(formData, CAMPOS_DA_COMISSAO) };
  }

  revalidarComissoes(id);
  if (!id) redirect(`/comissoes/${resultado.id}?criada=1`);
  return { mensagem: 'Alterações salvas.' };
}

export async function excluirComissaoDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  await excluirComissao(orgaoId, await autorDaRequisicao(sessao), String(formData.get('id') ?? ''));
  revalidarComissoes(null);
  redirect('/comissoes?excluida=1');
}

/** Membro do formulário: comissão, vereador e função (a função só entre as do enum). */
function lerMembro(formData: FormData) {
  return {
    comissaoId: String(formData.get('comissaoId') ?? ''),
    vereadorId: String(formData.get('vereadorId') ?? ''),
    funcao: funcaoDoFormulario(formData.get('funcao')),
    valores: { vereadorId: String(formData.get('vereadorId') ?? ''), funcao: String(formData.get('funcao') ?? '') },
  };
}

export async function incluirMembroDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const { comissaoId, vereadorId, funcao, valores } = lerMembro(formData);
  if (!vereadorId) return { erros: { vereadorId: 'Escolha o vereador.' }, valores };
  if (!funcao) return { erros: { funcao: 'Escolha a função.' }, valores };

  const resultado = await incluirNaComissao(orgaoId, await autorDaRequisicao(sessao), comissaoId, vereadorId, funcao);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DO_MEMBRO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores };
  }
  revalidarComissoes(comissaoId);
  return { mensagem: 'Membro incluído.' };
}

export async function alterarFuncaoDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const { comissaoId, vereadorId, funcao, valores } = lerMembro(formData);
  if (!funcao) return { erros: { funcao: 'Escolha a função.' }, valores };

  const resultado = await alterarFuncaoNaComissao(orgaoId, await autorDaRequisicao(sessao), comissaoId, vereadorId, funcao);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DO_MEMBRO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores };
  }
  revalidarComissoes(comissaoId);
  return { mensagem: 'Função salva.' };
}

/** Vem do `ConfirmarExclusao`: o vereador no `id` e a comissão num campo a mais. */
export async function tirarMembroDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const comissaoId = String(formData.get('comissaoId') ?? '');
  await tirarDaComissao(orgaoId, await autorDaRequisicao(sessao), comissaoId, String(formData.get('id') ?? ''));
  revalidarComissoes(comissaoId);
}
