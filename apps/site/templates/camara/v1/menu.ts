export interface ItemDeMenu {
  href: string;
  rotulo: string;
}

/** Menu principal do Template Câmara v1. Cresce conforme os módulos entram (notícias, agenda...). */
export const MENU_PRINCIPAL: ItemDeMenu[] = [
  { href: '/', rotulo: 'Início' },
  { href: '/sobre', rotulo: 'A Câmara' },
  { href: '/noticias', rotulo: 'Notícias' },
  { href: '/vereadores', rotulo: 'Vereadores' },
  { href: '/mesa-diretora', rotulo: 'Mesa Diretora' },
  { href: '/comissoes', rotulo: 'Comissões' },
];

/** Páginas institucionais obrigatórias, ligadas no rodapé e no mapa do site. */
export const PAGINAS_INSTITUCIONAIS: ItemDeMenu[] = [
  { href: '/acessibilidade', rotulo: 'Acessibilidade' },
  { href: '/privacidade', rotulo: 'Privacidade e proteção de dados' },
  { href: '/mapa-do-site', rotulo: 'Mapa do site' },
];
