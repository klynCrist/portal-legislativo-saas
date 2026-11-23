/**
 * Nomes e títulos que a vitrine, o painel e o histórico (auditoria) escrevem igual.
 */
import type {
  CategoriaTransparencia,
  DecisaoDoPedido,
  DecisaoDoRecurso,
  FuncaoComissao,
  SituacaoDoPedido,
  SituacaoManifestacao,
  TipoManifestacao,
} from './generated/prisma/client';

export const SITUACAO_DO_PEDIDO: Record<SituacaoDoPedido, string> = {
  RECEBIDO: 'Recebido',
  EM_ANALISE: 'Em análise',
  RESPONDIDO: 'Respondido',
};

/** Respostas ao pedido (LAI, art. 11), na ordem do formulário do painel. */
export const DECISAO_DO_PEDIDO: Record<DecisaoDoPedido, { rotulo: string; descricao: string }> = {
  CONCEDIDO: {
    rotulo: 'Acesso concedido',
    descricao: 'A informação vai na resposta (ou no PDF), ou a resposta diz onde ela já está publicada.',
  },
  PARCIALMENTE_CONCEDIDO: {
    rotulo: 'Acesso parcialmente concedido',
    descricao: 'Parte da informação é entregue; a resposta explica, com a base legal, por que o resto não.',
  },
  NEGADO: {
    rotulo: 'Acesso negado',
    descricao: 'Informação sigilosa ou pessoal, ou pedido genérico ou desproporcional: a resposta dá as razões de fato e de direito.',
  },
  INEXISTENTE: { rotulo: 'Informação inexistente', descricao: 'A Câmara não tem a informação pedida.' },
  SEM_COMPETENCIA: {
    rotulo: 'Fora da competência da Câmara',
    descricao: 'A informação é de outro órgão: a resposta diz qual, se a Câmara souber.',
  },
  NAO_E_PEDIDO: {
    rotulo: 'Não é pedido de informação',
    descricao: 'Reclamação, denúncia ou opinião: a resposta orienta a usar a Ouvidoria.',
  },
  REPETIDO: { rotulo: 'Pedido repetido', descricao: 'Igual a um pedido já respondido: a resposta indica o protocolo.' },
};

export const DECISAO_DO_RECURSO: Record<DecisaoDoRecurso, { rotulo: string; descricao: string }> = {
  PROVIDO: { rotulo: 'Recurso aceito', descricao: 'A informação é entregue na resposta ao recurso.' },
  PARCIALMENTE_PROVIDO: {
    rotulo: 'Recurso aceito em parte',
    descricao: 'Parte do que foi pedido é entregue; a resposta explica o resto.',
  },
  NAO_PROVIDO: { rotulo: 'Recurso negado', descricao: 'A resposta anterior fica mantida; a decisão dá as razões.' },
};

/** Tipos de manifestação da Lei 13.460 (art. 2º), na ordem do formulário. */
export const TIPO_DE_MANIFESTACAO: Record<TipoManifestacao, { rotulo: string; descricao: string }> = {
  RECLAMACAO: { rotulo: 'Reclamação', descricao: 'Insatisfação com um serviço, um atendimento ou uma decisão.' },
  DENUNCIA: { rotulo: 'Denúncia', descricao: 'Comunicação de irregularidade, abuso ou ato ilícito.' },
  SUGESTAO: { rotulo: 'Sugestão', descricao: 'Ideia para melhorar um serviço ou o funcionamento da Câmara.' },
  ELOGIO: { rotulo: 'Elogio', descricao: 'Reconhecimento de um bom atendimento ou de uma boa iniciativa.' },
  SOLICITACAO: { rotulo: 'Solicitação', descricao: 'Pedido de providência sobre um assunto.' },
};

export const SITUACAO_DA_MANIFESTACAO: Record<SituacaoManifestacao, string> = {
  RECEBIDA: 'Recebida',
  EM_ANALISE: 'Em análise',
  RESPONDIDA: 'Respondida',
  ARQUIVADA: 'Arquivada',
};

/** Funções numa comissão, na ordem em que aparecem na vitrine (a do enum). */
export const FUNCAO_NA_COMISSAO: Record<FuncaoComissao, string> = {
  PRESIDENTE: 'Presidente',
  VICE_PRESIDENTE: 'Vice-presidente',
  RELATOR: 'Relator(a)',
  MEMBRO: 'Membro',
};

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
