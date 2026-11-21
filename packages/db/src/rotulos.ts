/**
 * Nomes e títulos que a vitrine, o painel e o histórico (auditoria) escrevem igual.
 */
import type { CategoriaTransparencia } from './generated/prisma/client';

/** Seções da página de transparência, nesta ordem (a do enum). */
export const SECOES_DA_TRANSPARENCIA: Record<CategoriaTransparencia, { titulo: string; descricao: string }> = {
  RECEITAS_E_DESPESAS: {
    titulo: 'Receitas e despesas',
    descricao: 'Execução orçamentária e financeira da Câmara.',
  },
  LICITACOES_E_CONTRATOS: {
    titulo: 'Licitações e contratos',
    descricao: 'Compras, contratações e contratos em vigor.',
  },
  PESSOAL: {
    titulo: 'Pessoal',
    descricao: 'Servidores, remuneração e diárias.',
  },
  PLANEJAMENTO_E_PRESTACAO_DE_CONTAS: {
    titulo: 'Planejamento e prestação de contas',
    descricao: 'Relatórios fiscais, balanços e prestação de contas anual.',
  },
  OUTRAS: {
    titulo: 'Outras informações',
    descricao: 'Demais informações de interesse público.',
  },
};

/** "Lei Ordinária nº 1.245/2026" */
export function tituloDoDocumento({ tipo, numero, ano }: { tipo: string; numero: number; ano: number }): string {
  return `${tipo} nº ${new Intl.NumberFormat('pt-BR').format(numero)}/${ano}`;
}
