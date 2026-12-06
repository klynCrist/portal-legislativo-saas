'use server';

import { bibliotecaDeImagens } from '@portal/db';
import { guardarArquivo } from '@/lib/arquivos';
import { podeEditarPagina } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** Imagem da biblioteca como o campo do construtor mostra. */
export interface ImagemNoCampo {
  chave: string;
  nome: string;
  /** Nome do arquivo como foi enviado, para a busca e a lista. */
  nomeOriginal: string;
}

export type RespostaDoEnvioDaImagem = { ok: true; imagem: ImagemNoCampo } | { ok: false; mensagem: string };

/**
 * Imagem enviada pelo campo do construtor (destaques, capa do vídeo): passa pelo mesmo
 * processamento das outras telas (tipo conferido pelo conteúdo, sem metadados, versões
 * reduzidas) e entra na biblioteca do órgão. A descrição fica no bloco, ao lado.
 */
export async function enviarImagemDoBloco(formData: FormData): Promise<RespostaDoEnvioDaImagem> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarPagina(papel)) return { ok: false, mensagem: 'Sua conta não pode editar a página inicial.' };

  const enviado = formData.get('imagem');
  if (!(enviado instanceof File) || enviado.size === 0) return { ok: false, mensagem: 'Escolha uma imagem no computador.' };

  const envio = await guardarArquivo(orgaoId, sessao.user.id, enviado, 'imagem');
  if (!envio.ok) return { ok: false, mensagem: envio.mensagem };
  return { ok: true, imagem: { chave: envio.chave, nome: envio.nome, nomeOriginal: enviado.name.slice(0, 255) } };
}

export interface PaginaDaBiblioteca {
  itens: ImagemNoCampo[];
  total: number;
  porPagina: number;
}

/** As imagens já enviadas pelo órgão (em qualquer tela do painel), com busca pelo nome. */
export async function listarImagensDaBiblioteca(busca: string, pagina: number): Promise<PaginaDaBiblioteca> {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarPagina(papel)) return { itens: [], total: 0, porPagina: 0 };
  const { itens, total, porPagina } = await bibliotecaDeImagens(orgaoId, {
    busca: typeof busca === 'string' ? busca : '',
    pagina: Number(pagina) || 1,
  });
  return { itens: itens.map(({ chave, nome, nomeOriginal }) => ({ chave, nome, nomeOriginal })), total, porPagina };
}
