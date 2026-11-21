import { randomBytes } from 'node:crypto';
import { gerarSlug } from '@portal/ui';

/** 128 bits aleatórios em base64url (22 caracteres): o endereço do arquivo não dá para adivinhar. */
export function gerarChave(): string {
  return randomBytes(16).toString('base64url');
}

/** "Foto da Sessão (1).JPG" com extensão "jpg" vira "foto-da-sessao-1.jpg". */
export function nomeAmigavel(nomeOriginal: string, extensao: string): string {
  const semExtensao = nomeOriginal.replace(/\.[^.]*$/, '');
  return `${gerarSlug(semExtensao, 60) || 'arquivo'}.${extensao}`;
}

/** Nome da versão reduzida: sempre WebP ("foto.jpg" vira "foto.webp"). */
export function nomeDaVariante(nome: string): string {
  return `${nome.replace(/\.[^.]*$/, '')}.webp`;
}

/** Caminho no armazenamento: "{órgão}/{AAAA}/{MM}/{chave}.{extensão}". */
export function caminhoDoArquivo(orgaoId: string, chave: string, extensao: string, data = new Date()): string {
  if (!/^[\w-]+$/.test(orgaoId)) throw new Error(`Identificador de órgão inválido para caminho: ${orgaoId}`);
  const ano = data.getUTCFullYear();
  const mes = String(data.getUTCMonth() + 1).padStart(2, '0');
  return `${orgaoId}/${ano}/${mes}/${chave}.${extensao}`;
}

/** A versão reduzida fica ao lado do original: "{chave}-{largura}.webp". */
export function caminhoDaVariante(caminho: string, largura: number): string {
  return `${caminho.replace(/\.[^./]*$/, '')}-${largura}.webp`;
}

/** Endereço público na vitrine: /arquivos/{chave}/{nome}, ou /arquivos/{chave}/{largura}/{nome}.webp. */
export function enderecoDoArquivo(arquivo: { chave: string; nome: string }, largura?: number): string {
  return largura
    ? `/arquivos/${arquivo.chave}/${largura}/${nomeDaVariante(arquivo.nome)}`
    : `/arquivos/${arquivo.chave}/${arquivo.nome}`;
}
