'use server';

import { atualizarNoticia, criarNoticia, excluirNoticia } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { autorDaRequisicao } from '@/lib/autor';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { guardarArquivo } from '@/lib/arquivos';
import { CAMPOS_DA_NOTICIA, ERROS_DE_GRAVACAO, lerFormularioDeNoticia } from '@/lib/noticias';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/**
 * Cria (sem `id`) ou altera (com `id`) uma notícia do órgão ativo. A imagem enviada
 * agora substitui a atual; "remover" vale quando não veio outra. Se o resto do
 * formulário tiver erro, a imagem já enviada volta nos valores: ninguém envia de novo.
 */
export async function salvarNoticia(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const marca = await obterMarcaDoOrgao(orgaoId);

  let imagem = {
    imagemArquivoId: String(formData.get('imagemArquivoId') ?? ''),
    imagemChave: String(formData.get('imagemChave') ?? ''),
  };
  if (formData.get('removerImagem') === 'on') imagem = { imagemArquivoId: '', imagemChave: '' };
  const valores = () => ({ ...valoresDoFormulario(formData, CAMPOS_DA_NOTICIA), ...imagem });

  const enviada = formData.get('imagem');
  if (enviada instanceof File && enviada.size > 0) {
    const envio = await guardarArquivo(orgaoId, sessao.user.id, enviada, 'imagem');
    if (!envio.ok) return { erros: { imagem: envio.mensagem }, valores: valores() };
    imagem = { imagemArquivoId: envio.id, imagemChave: envio.chave };
  }

  const leitura = lerFormularioDeNoticia(formData, fusoDaUf(marca?.uf ?? ''), new Date(), imagem.imagemArquivoId || null);
  if (!leitura.ok) return { erros: leitura.erros, valores: { ...leitura.valores, ...imagem } };

  const id = String(formData.get('id') ?? '') || null;
  const autor = await autorDaRequisicao(sessao);
  const resultado = id
    ? await atualizarNoticia(orgaoId, autor, id, leitura.dados)
    : await criarNoticia(orgaoId, autor, leitura.dados);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DE_GRAVACAO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores: valores() };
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
