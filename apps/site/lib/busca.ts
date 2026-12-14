import { type ItemDeMenu, MENU_PRINCIPAL, PAGINAS_INSTITUCIONAIS } from '@/templates/camara/v1/menu';

/** Sem maiúsculas nem acentos, como a `normalizar_busca` do banco. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Todas as páginas fixas do template, com as subpáginas logo depois da página de cima. */
const PAGINAS_FIXAS = [...MENU_PRINCIPAL, ...PAGINAS_INSTITUCIONAIS].flatMap((pagina) => [pagina, ...(pagina.subpaginas ?? [])]);

/** Páginas fixas do template cujo nome ou palavras-chave contêm todos os termos. */
export function buscarPaginas(termos: string[]): ItemDeMenu[] {
  if (termos.length === 0) return [];
  const procurados = termos.map(normalizar);
  return PAGINAS_FIXAS.filter((pagina) => {
    const texto = normalizar(`${pagina.rotulo} ${pagina.palavrasChave ?? ''}`);
    return procurados.every((termo) => texto.includes(termo));
  });
}
