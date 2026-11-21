import { comOrgao } from './orgao';

export interface DadosDoArquivo {
  chave: string;
  caminho: string;
  nome: string;
  nomeOriginal: string;
  tipo: string;
  bytes: number;
  largura: number | null;
  altura: number | null;
  variantes: number[];
}

/** Registra um arquivo que o painel acabou de guardar no armazenamento. */
export async function registrarArquivo(
  orgaoId: string,
  enviadoPorId: string | null,
  dados: DadosDoArquivo,
): Promise<{ id: string; chave: string }> {
  return comOrgao(orgaoId, (tx) =>
    tx.arquivo.create({ data: { orgaoId, enviadoPorId, ...dados }, select: { id: true, chave: true } }),
  );
}

/** Arquivo do órgão pela chave do endereço; de outro órgão, o RLS esconde e vem `null`. */
export async function obterArquivo(orgaoId: string, chave: string) {
  return comOrgao(orgaoId, (tx) =>
    tx.arquivo.findFirst({ where: { chave }, select: { caminho: true, nome: true, tipo: true, variantes: true } }),
  );
}

/** O que a vitrine e o painel precisam para mostrar uma imagem (com `srcset`). */
export const RESUMO_DA_IMAGEM = { chave: true, nome: true, largura: true, altura: true, variantes: true } as const;

export interface ResumoDaImagem {
  chave: string;
  nome: string;
  largura: number | null;
  altura: number | null;
  variantes: number[];
}
