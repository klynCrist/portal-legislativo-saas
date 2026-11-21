import type { FuncaoComissao, SecaoDaBusca } from '@portal/db';

export const FUNCAO_NA_COMISSAO: Record<FuncaoComissao, string> = {
  PRESIDENTE: 'Presidente',
  VICE_PRESIDENTE: 'Vice-presidente',
  RELATOR: 'Relator(a)',
  MEMBRO: 'Membro',
};

export const TITULO_DA_SECAO_DA_BUSCA: Record<SecaoDaBusca, string> = {
  noticias: 'Notícias',
  documentos: 'Documentos legislativos',
  agenda: 'Agenda',
  vereadores: 'Vereadores',
  comissoes: 'Comissões',
  transparencia: 'Transparência',
};
