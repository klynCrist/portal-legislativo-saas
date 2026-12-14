/**
 * Menu do portal (Fase 8b): o órgão monta o menu do cabeçalho com páginas prontas do
 * template, páginas próprias e links externos, em até dois níveis (um grupo abre uma lista
 * de links). Guardado em `orgao_config.menu`; vazio, vale o menu padrão do template.
 *
 * Sem o cliente do banco: o editor do painel (no navegador) e a vitrine importam daqui
 * (`@portal/db/menu`). A gravação fica em `menu-do-orgao.ts`.
 */
import { SECOES_DA_TRANSPARENCIA } from './rotulos';

export const LIMITES_DO_MENU = {
  /** Itens no topo do menu (links e grupos): mais que isso não cabe numa linha legível. */
  itensNoTopo: 10,
  /** Links dentro de um grupo. */
  itensNoGrupo: 12,
  rotulo: 40,
  url: 300,
} as const;

/** Página do template que pode entrar no menu. */
export interface PaginaPronta {
  href: string;
  rotulo: string;
}

/** Link para uma página pronta, uma página própria (pelo id: o endereço pode mudar) ou outro site. */
export type LinkDoMenu =
  | { id: string; tipo: 'pagina'; href: string; rotulo?: string }
  | { id: string; tipo: 'propria'; paginaId: string; rotulo?: string }
  | { id: string; tipo: 'externo'; url: string; rotulo: string };

/** Grupo do topo: um botão que abre a lista dos links dele (não tem endereço próprio). */
export interface GrupoDoMenu {
  id: string;
  tipo: 'grupo';
  rotulo: string;
  itens: LinkDoMenu[];
}

export type ItemDoMenu = LinkDoMenu | GrupoDoMenu;

export interface MenuDoPortal {
  itens: ItemDoMenu[];
}

/** Páginas prontas do Template Câmara v1 (a vitrine confere que batem com as rotas dela). */
const PAGINAS_PRONTAS_CAMARA_V1: readonly PaginaPronta[] = [
  { href: '/', rotulo: 'Início' },
  { href: '/sobre', rotulo: 'Sobre a Câmara' },
  { href: '/noticias', rotulo: 'Notícias' },
  { href: '/agenda', rotulo: 'Agenda' },
  { href: '/vereadores', rotulo: 'Vereadores' },
  { href: '/mesa-diretora', rotulo: 'Mesa Diretora' },
  { href: '/comissoes', rotulo: 'Comissões' },
  { href: '/documentos', rotulo: 'Documentos' },
  { href: '/transparencia', rotulo: 'Transparência' },
  ...Object.values(SECOES_DA_TRANSPARENCIA).map((secao) => ({ href: `/transparencia/${secao.slug}`, rotulo: secao.titulo })),
  { href: '/ouvidoria', rotulo: 'Ouvidoria' },
  { href: '/e-sic', rotulo: 'e-SIC' },
  { href: '/acessibilidade', rotulo: 'Acessibilidade' },
  { href: '/privacidade', rotulo: 'Privacidade e proteção de dados' },
  { href: '/privacidade/solicitacao', rotulo: 'Solicitação sobre seus dados (LGPD)' },
  { href: '/mapa-do-site', rotulo: 'Mapa do site' },
  { href: '/busca', rotulo: 'Busca' },
];

/**
 * Menu padrão do Template Câmara v1: os assuntos da Câmara e o atendimento ao cidadão em
 * grupos, o resto direto no topo. O órgão muda no painel ("Menu do portal").
 */
const MENU_PADRAO_CAMARA_V1: MenuDoPortal = {
  itens: [
    { id: 'inicio', tipo: 'pagina', href: '/' },
    {
      id: 'a-camara',
      tipo: 'grupo',
      rotulo: 'A Câmara',
      itens: [
        { id: 'sobre', tipo: 'pagina', href: '/sobre' },
        { id: 'vereadores', tipo: 'pagina', href: '/vereadores' },
        { id: 'mesa-diretora', tipo: 'pagina', href: '/mesa-diretora' },
        { id: 'comissoes', tipo: 'pagina', href: '/comissoes' },
      ],
    },
    { id: 'noticias', tipo: 'pagina', href: '/noticias' },
    { id: 'agenda', tipo: 'pagina', href: '/agenda' },
    { id: 'documentos', tipo: 'pagina', href: '/documentos' },
    { id: 'transparencia', tipo: 'pagina', href: '/transparencia' },
    {
      id: 'atendimento',
      tipo: 'grupo',
      rotulo: 'Atendimento',
      itens: [
        { id: 'ouvidoria', tipo: 'pagina', href: '/ouvidoria' },
        { id: 'e-sic', tipo: 'pagina', href: '/e-sic' },
      ],
    },
  ],
};

const PAGINAS_PRONTAS: Record<string, Record<number, readonly PaginaPronta[]>> = { camara: { 1: PAGINAS_PRONTAS_CAMARA_V1 } };
const MENUS_PADRAO: Record<string, Record<number, MenuDoPortal>> = { camara: { 1: MENU_PADRAO_CAMARA_V1 } };

export function paginasProntas(template: string, versao: number): readonly PaginaPronta[] {
  return PAGINAS_PRONTAS[template]?.[versao] ?? PAGINAS_PRONTAS_CAMARA_V1;
}

export function menuPadrao(template: string, versao: number): MenuDoPortal {
  return MENUS_PADRAO[template]?.[versao] ?? MENU_PADRAO_CAMARA_V1;
}

/* ------------------------------------------------------------------------------------ */
/* Leitura e conferência                                                                 */
/* ------------------------------------------------------------------------------------ */

const ID_DO_ITEM = /^[a-z0-9-]{1,40}$/;

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

/** Endereço de link externo aceito: https, sem usuário e senha, no tamanho do menu. */
export function urlExternaValida(url: string): boolean {
  if (url.length > LIMITES_DO_MENU.url) return false;
  try {
    const endereco = new URL(url);
    return endereco.protocol === 'https:' && !endereco.username && !endereco.password && endereco.hostname.includes('.');
  } catch {
    return false;
  }
}

/** Um link como veio do banco ou do editor; `null` quando não dá para ler. */
function lerLink(dados: unknown): LinkDoMenu | null {
  if (!ehObjeto(dados) || typeof dados.id !== 'string') return null;
  const { id } = dados;
  const rotulo = texto(dados.rotulo);
  switch (dados.tipo) {
    case 'pagina':
      return typeof dados.href === 'string' ? { id, tipo: 'pagina', href: dados.href, ...(rotulo ? { rotulo } : {}) } : null;
    case 'propria':
      return typeof dados.paginaId === 'string' ? { id, tipo: 'propria', paginaId: dados.paginaId, ...(rotulo ? { rotulo } : {}) } : null;
    case 'externo':
      return typeof dados.url === 'string' ? { id, tipo: 'externo', url: dados.url.trim(), rotulo } : null;
    default:
      return null;
  }
}

function lerItem(dados: unknown): ItemDoMenu | null {
  if (ehObjeto(dados) && dados.tipo === 'grupo' && typeof dados.id === 'string') {
    const itens = Array.isArray(dados.itens) ? dados.itens.flatMap((item) => lerLink(item) ?? []) : [];
    return { id: dados.id, tipo: 'grupo', rotulo: texto(dados.rotulo), itens };
  }
  return lerLink(dados);
}

/**
 * O menu guardado, lido sem confiar no formato: o item que não dá para ler fica de fora.
 * `null` quando não há menu (vale o padrão do template).
 */
export function lerMenu(dados: unknown): MenuDoPortal | null {
  if (!ehObjeto(dados) || !Array.isArray(dados.itens)) return null;
  return { itens: dados.itens.flatMap((item) => lerItem(item) ?? []) };
}

/** O que o editor mostra e a gravação recusa; vazio quando o menu pode ser salvo. */
export function problemasDoMenu(
  dados: unknown,
  contexto: { paginasProntas: readonly PaginaPronta[]; paginasProprias: ReadonlySet<string> },
): string[] {
  if (!ehObjeto(dados) || !Array.isArray(dados.itens)) return ['O menu não pôde ser lido.'];
  const prontas = new Set(contexto.paginasProntas.map((pagina) => pagina.href));
  const problemas: string[] = [];
  const ids = new Set<string>();

  const conferirLink = (dadosDoLink: unknown, onde: string) => {
    const link = lerLink(dadosDoLink);
    if (!link) {
      problemas.push(`${onde}: item que não dá para ler (grupo dentro de grupo não é aceito).`);
      return;
    }
    conferirId(link.id, onde);
    conferirRotulo(link.rotulo, onde, link.tipo === 'externo');
    if (link.tipo === 'pagina' && !prontas.has(link.href)) problemas.push(`${onde}: essa página não existe no portal.`);
    if (link.tipo === 'propria' && !contexto.paginasProprias.has(link.paginaId)) {
      problemas.push(`${onde}: a página foi excluída. Remova o item do menu.`);
    }
    if (link.tipo === 'externo' && !urlExternaValida(link.url)) {
      problemas.push(`${onde}: o endereço precisa começar com https:// e ter até ${LIMITES_DO_MENU.url} caracteres.`);
    }
  };
  const conferirId = (id: string, onde: string) => {
    if (!ID_DO_ITEM.test(id) || ids.has(id)) problemas.push(`${onde}: identificador inválido ou repetido.`);
    ids.add(id);
  };
  const conferirRotulo = (rotulo: string | undefined, onde: string, obrigatorio: boolean) => {
    if (obrigatorio && !rotulo) problemas.push(`${onde}: escreva o texto do item.`);
    if (rotulo && rotulo.length > LIMITES_DO_MENU.rotulo) problemas.push(`${onde}: o texto pode ter até ${LIMITES_DO_MENU.rotulo} caracteres.`);
  };

  if (dados.itens.length === 0) problemas.push('O menu precisa de pelo menos um item.');
  if (dados.itens.length > LIMITES_DO_MENU.itensNoTopo) {
    problemas.push(`O topo do menu pode ter até ${LIMITES_DO_MENU.itensNoTopo} itens. Junte alguns num grupo.`);
  }
  dados.itens.forEach((item, indice) => {
    const onde = `Item ${indice + 1}`;
    if (ehObjeto(item) && item.tipo === 'grupo') {
      const rotulo = texto(item.rotulo);
      conferirId(typeof item.id === 'string' ? item.id : '', onde);
      conferirRotulo(rotulo, `Grupo ${rotulo ? `“${rotulo}”` : indice + 1}`, true);
      const itens = Array.isArray(item.itens) ? item.itens : [];
      if (itens.length === 0) problemas.push(`Grupo ${rotulo ? `“${rotulo}”` : indice + 1}: inclua pelo menos um link ou remova o grupo.`);
      if (itens.length > LIMITES_DO_MENU.itensNoGrupo) {
        problemas.push(`Grupo “${rotulo}”: até ${LIMITES_DO_MENU.itensNoGrupo} links por grupo.`);
      }
      for (const [posicao, link] of itens.entries()) conferirLink(link, `Grupo “${rotulo}”, item ${posicao + 1}`);
      return;
    }
    conferirLink(item, onde);
  });
  return problemas;
}

/** Os ids das páginas próprias que o menu usa (para buscar só elas). */
export function paginasPropriasDoMenu(menu: MenuDoPortal): string[] {
  return menu.itens.flatMap((item) => (item.tipo === 'grupo' ? item.itens : [item])).flatMap((link) => (link.tipo === 'propria' ? [link.paginaId] : []));
}

/* ------------------------------------------------------------------------------------ */
/* Menu pronto para desenhar                                                             */
/* ------------------------------------------------------------------------------------ */

export interface LinkPronto {
  tipo: 'link';
  id: string;
  href: string;
  rotulo: string;
  /** Outro site: o template mostra o ícone e "(site externo)". */
  externo: boolean;
}

export interface GrupoPronto {
  tipo: 'grupo';
  id: string;
  rotulo: string;
  itens: LinkPronto[];
}

export type ItemPronto = LinkPronto | GrupoPronto;

/**
 * O menu com endereço e texto de cada link, como a vitrine desenha. Página própria que
 * não está em `paginasNoAr` (fora do ar, excluída ou de outro órgão) e página pronta que o
 * template não tem ficam de fora; grupo que fica vazio também. Item com identificador fora
 * do formato também sai: o id vira atributo e entra num seletor na vitrine, e só o painel
 * confere ao gravar (alguém pode gravar direto no banco).
 */
export function montarMenu(
  menu: MenuDoPortal,
  prontas: readonly PaginaPronta[],
  paginasNoAr: ReadonlyMap<string, { slug: string; titulo: string }>,
): ItemPronto[] {
  const rotuloPronto = new Map(prontas.map((pagina) => [pagina.href, pagina.rotulo]));
  const montarLink = (link: LinkDoMenu): LinkPronto | null => {
    if (!ID_DO_ITEM.test(link.id)) return null;
    if (link.tipo === 'pagina') {
      const padrao = rotuloPronto.get(link.href);
      return padrao ? { tipo: 'link', id: link.id, href: link.href, rotulo: link.rotulo || padrao, externo: false } : null;
    }
    if (link.tipo === 'propria') {
      const pagina = paginasNoAr.get(link.paginaId);
      return pagina ? { tipo: 'link', id: link.id, href: `/${pagina.slug}`, rotulo: link.rotulo || pagina.titulo, externo: false } : null;
    }
    return urlExternaValida(link.url) && link.rotulo ? { tipo: 'link', id: link.id, href: link.url, rotulo: link.rotulo, externo: true } : null;
  };
  return menu.itens.flatMap((item): ItemPronto[] => {
    if (item.tipo !== 'grupo') {
      const link = montarLink(item);
      return link ? [link] : [];
    }
    const itens = item.itens.flatMap((link) => montarLink(link) ?? []);
    return itens.length > 0 && item.rotulo && ID_DO_ITEM.test(item.id) ? [{ tipo: 'grupo', id: item.id, rotulo: item.rotulo, itens }] : [];
  });
}
