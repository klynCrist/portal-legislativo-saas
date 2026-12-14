import type { CategoriaTransparencia } from '@portal/db';
// Só os rótulos, sem o cliente do banco: o menu do template também usa este arquivo.
import { SECOES_DA_TRANSPARENCIA } from '@portal/db/rotulos';
import type { NomeDoIcone } from '@/components/Icone';

/** Seções na ordem da página de transparência. */
export const CATEGORIAS_DA_TRANSPARENCIA = Object.keys(SECOES_DA_TRANSPARENCIA) as CategoriaTransparencia[];

export const ICONE_DA_SECAO: Record<CategoriaTransparencia, NomeDoIcone> = {
  RECEITAS_E_DESPESAS: 'grafico',
  LICITACOES_E_CONTRATOS: 'documento',
  PESSOAL: 'pessoas',
  PLANEJAMENTO_E_PRESTACAO_DE_CONTAS: 'calendario',
  OUTRAS: 'camara',
};

/** Endereço da página da seção: "/transparencia/licitacoes-e-contratos". */
export function enderecoDaSecao(categoria: CategoriaTransparencia): string {
  return `/transparencia/${SECOES_DA_TRANSPARENCIA[categoria].slug}`;
}

/** A seção de um endereço (o `slug`); `null` quando não é de nenhuma. */
export function secaoDoEndereco(slug: string): CategoriaTransparencia | null {
  return CATEGORIAS_DA_TRANSPARENCIA.find((categoria) => SECOES_DA_TRANSPARENCIA[categoria].slug === slug) ?? null;
}
