import type { CategoriaTransparencia } from '@portal/db';
import { SECOES_DA_TRANSPARENCIA } from '@portal/db/rotulos';
import { CATEGORIAS_DA_TRANSPARENCIA, enderecoDaSecao } from '@/lib/transparencia';

export interface ItemDeMenu {
  href: string;
  rotulo: string;
  /** Outras palavras que levam a esta página na busca do portal. */
  palavrasChave?: string;
  /** Coluna do rodapé: a instituição ou a informação e os serviços ao cidadão. */
  grupo?: 'legislativo' | 'servicos';
  /** Páginas dentro desta: entram no mapa do site e na busca, não no cabeçalho nem no rodapé. */
  subpaginas?: ItemDeMenu[];
}

/** Outras palavras que levam à página de cada seção da transparência na busca. */
const PALAVRAS_DA_TRANSPARENCIA: Record<CategoriaTransparencia, string> = {
  RECEITAS_E_DESPESAS:
    'receita receitas despesa despesas orçamento execução orçamentária financeira duodécimo repasse repasses empenho empenhos pagamentos',
  LICITACOES_E_CONTRATOS:
    'licitação licitações contrato contratos compras pregão dispensa inexigibilidade edital editais aditivo aditivos ata de registro de preços',
  PESSOAL:
    'servidor servidores folha de pagamento remuneração salário salários diária diárias concurso concursos processo seletivo estagiários cargos',
  PLANEJAMENTO_E_PRESTACAO_DE_CONTAS:
    'prestação de contas balanço balanços relatório de gestão fiscal rgf lrf rreo ppa ldo loa plano plurianual diretrizes orçamentárias julgamento das contas',
  OUTRAS: 'demais informações de interesse público',
};

/**
 * Páginas principais do Template Câmara v1, para o rodapé, o mapa do site e a busca. O
 * cabeçalho mostra o menu do órgão (Fase 8b, `@portal/db/menu`), e quem oferece as páginas
 * para esse menu é o `paginasProntas`: página nova entra nos dois.
 */
export const MENU_PRINCIPAL: ItemDeMenu[] = [
  { href: '/', rotulo: 'Início', palavrasChave: 'página inicial' },
  {
    href: '/sobre',
    rotulo: 'A Câmara',
    palavrasChave: 'sobre institucional contato endereço horário de atendimento',
    grupo: 'legislativo',
  },
  { href: '/noticias', rotulo: 'Notícias', palavrasChave: 'imprensa comunicação', grupo: 'servicos' },
  {
    href: '/agenda',
    rotulo: 'Agenda',
    palavrasChave: 'evento eventos sessão sessões audiência audiências públicas calendário',
    grupo: 'servicos',
  },
  { href: '/vereadores', rotulo: 'Vereadores', palavrasChave: 'vereador vereadora parlamentares gabinetes', grupo: 'legislativo' },
  { href: '/mesa-diretora', rotulo: 'Mesa Diretora', palavrasChave: 'presidente presidência secretário', grupo: 'legislativo' },
  { href: '/comissoes', rotulo: 'Comissões', palavrasChave: 'comissão comissões permanentes', grupo: 'legislativo' },
  {
    href: '/documentos',
    rotulo: 'Documentos',
    palavrasChave:
      'documentos legislativos lei leis legislação projeto projetos resolução resoluções decreto decretos requerimento requerimentos indicação indicações moção moções',
    grupo: 'servicos',
  },
  {
    href: '/transparencia',
    rotulo: 'Transparência',
    palavrasChave: 'acesso à informação lai transparência ativa',
    grupo: 'servicos',
    // Uma página por seção: a busca leva direto à seção ("licitações", "folha de pagamento").
    subpaginas: CATEGORIAS_DA_TRANSPARENCIA.map((categoria) => ({
      href: enderecoDaSecao(categoria),
      rotulo: SECOES_DA_TRANSPARENCIA[categoria].titulo,
      palavrasChave: PALAVRAS_DA_TRANSPARENCIA[categoria],
    })),
  },
  {
    href: '/ouvidoria',
    rotulo: 'Ouvidoria',
    palavrasChave:
      'reclamação reclamações denúncia denúncias sugestão sugestões elogio elogios solicitação manifestação protocolo atendimento ao cidadão fale conosco',
    grupo: 'servicos',
  },
  {
    href: '/e-sic',
    rotulo: 'e-SIC',
    palavrasChave:
      'lei de acesso à informação lai pedido de informação pedidos sic serviço de informação ao cidadão recurso relatório transparência passiva',
    grupo: 'servicos',
  },
];

/** Páginas institucionais obrigatórias, ligadas no rodapé e no mapa do site. */
export const PAGINAS_INSTITUCIONAIS: ItemDeMenu[] = [
  { href: '/acessibilidade', rotulo: 'Acessibilidade', palavrasChave: 'libras vlibras alto contraste tamanho da fonte atalhos teclado emag' },
  { href: '/privacidade', rotulo: 'Privacidade e proteção de dados', palavrasChave: 'lgpd dados pessoais cookies encarregado' },
  {
    href: '/privacidade/solicitacao',
    rotulo: 'Solicitação sobre seus dados (LGPD)',
    palavrasChave:
      'lgpd titular direitos acesso aos dados correção eliminação exclusão portabilidade consentimento revogação oposição encarregado',
  },
  { href: '/mapa-do-site', rotulo: 'Mapa do site', palavrasChave: 'todas as páginas' },
  { href: '/busca', rotulo: 'Busca', palavrasChave: 'pesquisa pesquisar procurar' },
];

// O acesso rápido da página inicial é um bloco (`@portal/blocos`): cada órgão edita o seu.
