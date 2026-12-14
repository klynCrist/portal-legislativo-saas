'use server';

import { alterarEnderecoDaPagina, criarPaginaPropria, excluirPaginaPropria, tirarPaginaDoAr } from '@portal/db';
import { gerarSlug } from '@portal/ui';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { autorDaRequisicao } from '@/lib/autor';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { podeEditarPagina, podePublicarPagina } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

const SO_QUEM_PUBLICA = 'Só responsável e administradores mudam o endereço, tiram do ar e excluem páginas.';

/**
 * Nova página própria (Fase 8a), em branco e fora do ar. Toda a equipe cria (como edita o
 * rascunho); sem endereço escrito, ele sai do título. Criada, abre no construtor.
 */
export async function criarPaginaDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  const valores = valoresDoFormulario(formData, ['titulo', 'endereco'] as const);
  if (!podeEditarPagina(papel)) return { mensagem: 'Seu papel no órgão não cria páginas.', valores };

  const titulo = valores.titulo.trim();
  const endereco = valores.endereco.trim() || gerarSlug(titulo, 60);
  const resultado = await criarPaginaPropria(orgaoId, await autorDaRequisicao(sessao), { titulo, endereco });
  if (!resultado.ok) {
    switch (resultado.erro) {
      case 'titulo-invalido':
        return { erros: { titulo: resultado.mensagem }, valores };
      case 'endereco-invalido':
        return { erros: { endereco: resultado.mensagem }, valores: { ...valores, endereco } };
      case 'endereco-em-uso':
        return { erros: { endereco: 'Já existe uma página com esse endereço.' }, valores: { ...valores, endereco } };
      case 'limite':
        return { mensagem: resultado.mensagem, valores };
      default:
        return { mensagem: 'Não foi possível criar a página.', valores };
    }
  }
  revalidatePath('/paginas');
  redirect(`/paginas/${resultado.endereco}`);
}

/** Muda o endereço de uma página própria (`id` é o endereço atual). */
export async function alterarEnderecoDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  const { id, endereco } = valoresDoFormulario(formData, ['id', 'endereco'] as const);
  if (!podePublicarPagina(papel)) return { erros: { endereco: SO_QUEM_PUBLICA }, valores: { endereco } };

  const resultado = await alterarEnderecoDaPagina(orgaoId, await autorDaRequisicao(sessao), id, endereco);
  if (!resultado.ok) {
    const mensagem =
      resultado.erro === 'endereco-invalido'
        ? resultado.mensagem
        : resultado.erro === 'endereco-em-uso'
          ? 'Já existe uma página com esse endereço.'
          : 'Essa página não existe mais.';
    return { erros: { endereco: mensagem }, valores: { endereco } };
  }
  revalidatePath('/paginas');
  revalidatePath(`/paginas/${id}`);
  return {
    mensagem: resultado.endereco === id ? 'O endereço continua o mesmo.' : `Endereço alterado: a página agora fica em /${resultado.endereco}.`,
    valores: { endereco: resultado.endereco },
  };
}

/** Tira uma página própria do ar (`id` é o endereço). Publicar no construtor a põe de volta. */
export async function tirarDoArDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podePublicarPagina(papel)) return;
  const { id } = valoresDoFormulario(formData, ['id'] as const);
  await tirarPaginaDoAr(orgaoId, await autorDaRequisicao(sessao), id);
  revalidatePath('/paginas');
  revalidatePath(`/paginas/${id}`);
}

/** Exclui uma página própria (`id` é o endereço); ela fica inteira no histórico. */
export async function excluirPaginaDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podePublicarPagina(papel)) return;
  const { id } = valoresDoFormulario(formData, ['id'] as const);
  const excluida = await excluirPaginaPropria(orgaoId, await autorDaRequisicao(sessao), id);
  revalidatePath('/paginas');
  if (excluida) redirect('/paginas?excluida=1');
}
