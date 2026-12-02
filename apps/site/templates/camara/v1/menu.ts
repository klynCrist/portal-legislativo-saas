import type { Acesso } from '@/components/ListaDeAcessos';

export interface ItemDeMenu {
  href: string;
  rotulo: string;
  /** Outras palavras que levam a esta página na busca do portal. */
  palavrasChave?: string;
  /** Coluna do rodapé: a instituição ou a informação e os serviços ao cidadão. */
  grupo?: 'legislativo' | 'servicos';
}

/** Menu principal do Template Câmara v1. Cresce conforme os módulos entram. */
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
    palavrasChave:
      'acesso à informação lai receita receitas despesa despesas orçamento licitação licitações contrato contratos folha de pagamento diária diárias prestação de contas',
    grupo: 'servicos',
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

/** Acesso rápido da página inicial: o que o cidadão mais procura numa Câmara. */
export const ACESSO_RAPIDO: Acesso[] = [
  { href: '/documentos', rotulo: 'Documentos legislativos', descricao: 'Leis, resoluções, projetos e requerimentos.', icone: 'documento' },
  { href: '/transparencia', rotulo: 'Transparência', descricao: 'Receitas, despesas, licitações e pessoal.', icone: 'grafico' },
  { href: '/ouvidoria', rotulo: 'Ouvidoria', descricao: 'Reclamações, denúncias, sugestões e elogios.', icone: 'balao' },
  { href: '/agenda', rotulo: 'Agenda', descricao: 'Sessões, audiências públicas e reuniões de comissões.', icone: 'calendario' },
  { href: '/vereadores', rotulo: 'Vereadores', descricao: 'Composição da Câmara e contatos dos gabinetes.', icone: 'pessoas' },
  { href: '/comissoes', rotulo: 'Comissões', descricao: 'Comissões permanentes e seus membros.', icone: 'grupo' },
];
