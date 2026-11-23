import type { SecaoDaBusca } from '@portal/db';

// Mesmo texto no painel e no histórico: o rótulo mora no pacote do banco.
export { FUNCAO_NA_COMISSAO } from '@portal/db';

export const TITULO_DA_SECAO_DA_BUSCA: Record<SecaoDaBusca, string> = {
  noticias: 'Notícias',
  documentos: 'Documentos legislativos',
  agenda: 'Agenda',
  vereadores: 'Vereadores',
  comissoes: 'Comissões',
  transparencia: 'Transparência',
};
