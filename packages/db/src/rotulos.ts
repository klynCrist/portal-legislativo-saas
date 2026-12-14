/**
 * Nomes e títulos que a vitrine, o painel e o histórico (auditoria) escrevem igual.
 */
import type {
  CategoriaTransparencia,
  DecisaoDaSolicitacao,
  DecisaoDoPedido,
  DecisaoDoRecurso,
  DireitoDoTitular,
  FuncaoComissao,
  SituacaoDaSolicitacao,
  SituacaoDoPedido,
  SituacaoManifestacao,
  TipoManifestacao,
} from './generated/prisma/client';

/** Direitos do titular (LGPD, art. 18), na ordem do formulário da vitrine. */
export const DIREITO_DO_TITULAR: Record<DireitoDoTitular, { rotulo: string; descricao: string }> = {
  CONFIRMACAO_E_ACESSO: {
    rotulo: 'Confirmar e acessar meus dados',
    descricao: 'Saber se a Câmara trata dados seus e receber uma cópia deles (art. 18, I e II).',
  },
  CORRECAO: { rotulo: 'Corrigir dados', descricao: 'Corrigir dados incompletos, errados ou desatualizados (art. 18, III).' },
  ELIMINACAO: {
    rotulo: 'Anonimizar, bloquear ou eliminar dados',
    descricao: 'Dados desnecessários, excessivos ou tratados fora da lei, ou tratados com o seu consentimento (art. 18, IV e VI).',
  },
  PORTABILIDADE: { rotulo: 'Portabilidade', descricao: 'Receber os dados num formato para levar a outro serviço (art. 18, V).' },
  COMPARTILHAMENTO: {
    rotulo: 'Saber com quem os dados foram compartilhados',
    descricao: 'Quais órgãos e entidades receberam os seus dados (art. 18, VII).',
  },
  CONSENTIMENTO: {
    rotulo: 'Consentimento',
    descricao: 'Saber o que acontece se não consentir, ou revogar um consentimento dado (art. 18, VIII e IX).',
  },
  OPOSICAO: {
    rotulo: 'Opor-me a um tratamento',
    descricao: 'Contestar um tratamento feito sem o seu consentimento que não siga a lei (art. 18, § 2º).',
  },
};

export const SITUACAO_DA_SOLICITACAO: Record<SituacaoDaSolicitacao, string> = {
  RECEBIDA: 'Recebida',
  EM_ANALISE: 'Em análise',
  RESPONDIDA: 'Respondida',
};

/** Respostas à solicitação (art. 18, § 4º, e art. 19), na ordem do formulário do painel. */
export const DECISAO_DA_SOLICITACAO: Record<DecisaoDaSolicitacao, { rotulo: string; descricao: string }> = {
  ATENDIDA: { rotulo: 'Atendida', descricao: 'O pedido foi atendido: a resposta (ou o PDF) traz os dados ou diz o que foi feito.' },
  PARCIALMENTE_ATENDIDA: { rotulo: 'Atendida em parte', descricao: 'Parte do pedido foi atendida; a resposta explica o resto.' },
  NEGADA: { rotulo: 'Negada', descricao: 'O pedido não pode ser atendido: a resposta dá as razões de fato e de direito.' },
  SEM_DADOS: { rotulo: 'Sem dados da pessoa', descricao: 'A Câmara não tem dados pessoais desta pessoa.' },
  NAO_E_CONTROLADORA: {
    rotulo: 'A Câmara não é a controladora',
    descricao: 'Os dados são de outro órgão ou entidade: a resposta indica quem, se a Câmara souber.',
  },
};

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

/**
 * Seções da página de transparência, nesta ordem (a do enum). O `slug` é o endereço da
 * página da seção na vitrine (`/transparencia/{slug}`): não mude, há links para ele.
 */
export const SECOES_DA_TRANSPARENCIA: Record<CategoriaTransparencia, { titulo: string; descricao: string; slug: string }> = {
  RECEITAS_E_DESPESAS: {
    titulo: 'Receitas e despesas',
    descricao: 'Execução orçamentária e financeira da Câmara.',
    slug: 'receitas-e-despesas',
  },
  LICITACOES_E_CONTRATOS: {
    titulo: 'Licitações e contratos',
    descricao: 'Compras, contratações e contratos em vigor.',
    slug: 'licitacoes-e-contratos',
  },
  PESSOAL: {
    titulo: 'Pessoal',
    descricao: 'Servidores, remuneração e diárias.',
    slug: 'pessoal',
  },
  PLANEJAMENTO_E_PRESTACAO_DE_CONTAS: {
    titulo: 'Planejamento e prestação de contas',
    descricao: 'Relatórios fiscais, balanços e prestação de contas anual.',
    slug: 'planejamento-e-prestacao-de-contas',
  },
  OUTRAS: {
    titulo: 'Outras informações',
    descricao: 'Demais informações de interesse público.',
    slug: 'outras-informacoes',
  },
};

/** Tamanho máximo do endereço de uma página própria (o banco confere o mesmo). */
export const TAMANHO_DO_ENDERECO_DA_PAGINA = 60;

/**
 * Endereços que as páginas próprias (Fase 8a) não podem usar: a página inicial, cada
 * página pronta da vitrine (as pastas de `apps/site/app/[host]`, conferidas por teste), o
 * que o proxy manda para o painel e nomes guardados para páginas que ainda vão entrar (as
 * do SAPL, depois do piloto).
 */
export const ENDERECOS_RESERVADOS: ReadonlySet<string> = new Set([
  'inicio',
  'acessibilidade',
  'agenda',
  'arquivos',
  'busca',
  'comissoes',
  'documentos',
  'e-sic',
  'mapa-do-site',
  'mesa-diretora',
  'noticias',
  'ouvidoria',
  'previa',
  'privacidade',
  'sobre',
  'transparencia',
  'vereadores',
  'admin',
  'login',
  'api',
  'paginas',
  'sessoes',
  'pautas',
  'materias',
  'normas',
  'votacoes',
]);

const FORMATO_DO_ENDERECO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** O que há de errado no endereço de uma página própria, ou `null` se ele serve. */
export function problemaDoEnderecoDaPagina(endereco: string): string | null {
  if (!endereco) return 'Escreva o endereço da página.';
  if (endereco.length > TAMANHO_DO_ENDERECO_DA_PAGINA) {
    return `O endereço pode ter até ${TAMANHO_DO_ENDERECO_DA_PAGINA} letras.`;
  }
  if (!FORMATO_DO_ENDERECO.test(endereco)) {
    return 'Use só letras minúsculas sem acento, números e hífens entre as palavras (ex.: historia-da-camara).';
  }
  if (ENDERECOS_RESERVADOS.has(endereco)) return `O endereço /${endereco} é de uma página do portal: escolha outro.`;
  return null;
}

/** "Lei Ordinária nº 1.245/2026" */
export function tituloDoDocumento({ tipo, numero, ano }: { tipo: string; numero: number; ano: number }): string {
  return `${tipo} nº ${new Intl.NumberFormat('pt-BR').format(numero)}/${ano}`;
}

const PAPEIS_NO_ORGAO: Record<string, string> = {
  owner: 'responsável',
  admin: 'administrador',
  member: 'membro',
};

/** Nome do papel de alguém na equipe do órgão ("responsável", "administrador", "membro"). */
export function rotuloDoPapel(papel: string): string {
  return PAPEIS_NO_ORGAO[papel] ?? papel;
}
