'use server';

import { atualizarNoticia, criarNoticia, excluirNoticia } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { autorDaRequisicao } from '@/lib/autor';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { CAMPOS_DA_NOTICIA, ERROS_DE_GRAVACAO, lerFormularioDeNoticia } from '@/lib/noticias';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** Cria (sem `id`) ou altera (com `id`) uma notícia do órgão ativo. */
export async function salvarNoticia(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const marca = await obterMarcaDoOrgao(orgaoId);
  const leitura = lerFormularioDeNoticia(formData, fusoDaUf(marca?.uf ?? ''));
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const id = String(formData.get('id') ?? '') || null;
  const autor = await autorDaRequisicao(sessao);
  const resultado = id
    ? await atualizarNoticia(orgaoId, autor, id, leitura.dados)
    : await criarNoticia(orgaoId, autor, leitura.dados);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DE_GRAVACAO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores: valoresDoFormulario(formData, CAMPOS_DA_NOTICIA) };
  }

  revalidatePath('/noticias');
  revalidatePath('/');
  if (!id) redirect(`/noticias/${resultado.id}?criada=1`);
  revalidatePath(`/noticias/${id}`);
  return { mensagem: 'Notícia salva.' };
}

export async function excluirNoticiaDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const id = String(formData.get('id') ?? '');
  await excluirNoticia(orgaoId, await autorDaRequisicao(sessao), id);
  revalidatePath('/noticias');
  revalidatePath('/');
  redirect('/noticias?excluida=1');
}
