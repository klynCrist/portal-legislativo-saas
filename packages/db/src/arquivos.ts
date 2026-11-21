import { Prisma } from './generated/prisma/client';
import { comOrgao, type TransacaoDoOrgao } from './orgao';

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

/** O que a vitrine e o painel precisam para o link de um arquivo (o eMAG pede formato e tamanho). */
export const RESUMO_DO_ARQUIVO = { chave: true, nome: true, tipo: true, bytes: true } as const;

export interface ResumoDoArquivo {
  chave: string;
  nome: string;
  tipo: string;
  bytes: number;
}

/**
 * O arquivo existe, é do órgão da transação (o RLS esconde os dos outros) e é do
 * tipo que o campo aceita? Use antes de gravar uma referência a `arquivo`.
 */
export async function arquivoDoOrgao(tx: TransacaoDoOrgao, id: string, tipo: 'imagem' | 'pdf'): Promise<boolean> {
  const arquivo = await tx.arquivo.findFirst({
    where: { id, tipo: tipo === 'imagem' ? { startsWith: 'image/' } : 'application/pdf' },
    select: { id: true },
  });
  return arquivo !== null;
}

/** Para SQL próprio com `LEFT JOIN arquivo a`: as colunas que `separarArquivo` junta de volta. */
export const COLUNAS_DO_ARQUIVO_ENVIADO = Prisma.sql`a.chave AS "enviadoChave", a.nome AS "enviadoNome", a.tipo AS "enviadoTipo", a.bytes AS "enviadoBytes"`;

interface ColunasDoArquivoEnviado {
  enviadoChave: string | null;
  enviadoNome: string | null;
  enviadoTipo: string | null;
  enviadoBytes: number | null;
}

/** Linha de SQL próprio com `COLUNAS_DO_ARQUIVO_ENVIADO` → `arquivo` (ou `null`, sem arquivo enviado). */
export function separarArquivo<T extends ColunasDoArquivoEnviado>(linha: T): Omit<T, keyof ColunasDoArquivoEnviado> & { arquivo: ResumoDoArquivo | null } {
  const { enviadoChave, enviadoNome, enviadoTipo, enviadoBytes, ...resto } = linha;
  const arquivo =
    enviadoChave && enviadoNome && enviadoTipo && enviadoBytes !== null
      ? { chave: enviadoChave, nome: enviadoNome, tipo: enviadoTipo, bytes: enviadoBytes }
      : null;
  return { ...resto, arquivo };
}
