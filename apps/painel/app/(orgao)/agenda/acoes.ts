'use server';

import { atualizarEvento, criarEvento, excluirEvento } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { CAMPOS_DO_EVENTO, ERROS_DO_EVENTO, lerFormularioDeEvento } from '@/lib/agenda';
import { autorDaRequisicao } from '@/lib/autor';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** Cria (sem `id`) ou altera (com `id`) um evento da agenda do órgão ativo. */
export async function salvarEvento(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const marca = await obterMarcaDoOrgao(orgaoId);
  const leitura = lerFormularioDeEvento(formData, fusoDaUf(marca?.uf ?? ''));
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const id = String(formData.get('id') ?? '') || null;
  const autor = await autorDaRequisicao(sessao);
  const resultado = id
    ? await atualizarEvento(orgaoId, autor, id, leitura.dados)
    : await criarEvento(orgaoId, autor, leitura.dados);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DO_EVENTO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores: valoresDoFormulario(formData, CAMPOS_DO_EVENTO) };
  }

  revalidatePath('/agenda');
  revalidatePath('/');
  if (!id) redirect(`/agenda/${resultado.id}?criado=1`);
  revalidatePath(`/agenda/${id}`);
  return { mensagem: 'Evento salvo.' };
}

export async function excluirEventoDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  await excluirEvento(orgaoId, await autorDaRequisicao(sessao), String(formData.get('id') ?? ''));
  revalidatePath('/agenda');
  revalidatePath('/');
  redirect('/agenda?excluido=1');
}
