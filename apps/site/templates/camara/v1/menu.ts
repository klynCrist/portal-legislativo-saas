export interface ItemDeMenu {
  href: string;
  rotulo: string;
  /** Outras palavras que levam a esta página na busca do portal. */
  palavrasChave?: string;
}

/** Menu principal do Template Câmara v1. Cresce conforme os módulos entram. */
export const MENU_PRINCIPAL: ItemDeMenu[] = [
  { href: '/', rotulo: 'Início', palavrasChave: 'página inicial' },
  { href: '/sobre', rotulo: 'A Câmara', palavrasChave: 'sobre institucional contato endereço horário de atendimento' },
  { href: '/noticias', rotulo: 'Notícias', palavrasChave: 'imprensa comunicação' },
  { href: '/agenda', rotulo: 'Agenda', palavrasChave: 'evento eventos sessão sessões audiência audiências públicas calendário' },
  { href: '/vereadores', rotulo: 'Vereadores', palavrasChave: 'vereador vereadora parlamentares gabinetes' },
  { href: '/mesa-diretora', rotulo: 'Mesa Diretora', palavrasChave: 'presidente presidência secretário' },
  { href: '/comissoes', rotulo: 'Comissões', palavrasChave: 'comissão comissões permanentes' },
  {
    href: '/documentos',
    rotulo: 'Documentos',
    palavrasChave:
      'documentos legislativos lei leis legislação projeto projetos resolução resoluções decreto decretos requerimento requerimentos indicação indicações moção moções',
  },
  {
    href: '/transparencia',
    rotulo: 'Transparência',
    palavrasChave:
      'acesso à informação lai receita receitas despesa despesas orçamento licitação licitações contrato contratos folha de pagamento diária diárias prestação de contas',
  },
];

/** Páginas institucionais obrigatórias, ligadas no rodapé e no mapa do site. */
export const PAGINAS_INSTITUCIONAIS: ItemDeMenu[] = [
  { href: '/acessibilidade', rotulo: 'Acessibilidade', palavrasChave: 'libras vlibras alto contraste tamanho da fonte atalhos teclado emag' },
  { href: '/privacidade', rotulo: 'Privacidade e proteção de dados', palavrasChave: 'lgpd dados pessoais cookies encarregado' },
  { href: '/mapa-do-site', rotulo: 'Mapa do site', palavrasChave: 'todas as páginas' },
  { href: '/busca', rotulo: 'Busca', palavrasChave: 'pesquisa pesquisar procurar' },
];
