import type { CategoriaTransparencia, FuncaoComissao, SecaoDaBusca } from '@portal/db';

export const FUNCAO_NA_COMISSAO: Record<FuncaoComissao, string> = {
  PRESIDENTE: 'Presidente',
  VICE_PRESIDENTE: 'Vice-presidente',
  RELATOR: 'Relator(a)',
  MEMBRO: 'Membro',
};

/** Seções da página de transparência, nesta ordem. */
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

export const TITULO_DA_SECAO_DA_BUSCA: Record<SecaoDaBusca, string> = {
  noticias: 'Notícias',
  documentos: 'Documentos legislativos',
  agenda: 'Agenda',
  vereadores: 'Vereadores',
  comissoes: 'Comissões',
  transparencia: 'Transparência',
};
