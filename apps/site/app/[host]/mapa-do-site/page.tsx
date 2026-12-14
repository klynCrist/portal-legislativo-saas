import { paginasPropriasPublicadas } from '@portal/db';
import type { ItemPronto } from '@portal/db/menu';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
import { menuDaVitrine } from '@/lib/menu-do-portal';
import { exigirOrgao } from '@/lib/orgao';
import { type ItemDeMenu, MENU_PRINCIPAL, PAGINAS_INSTITUCIONAIS } from '@/templates/camara/v1/menu';

export const metadata: Metadata = { title: 'Mapa do site' };

/** Um item do mapa: link (com as subpáginas embaixo) ou o nome de um grupo do menu. */
interface ItemDoMapa {
  chave: string;
  rotulo: string;
  href?: string;
  externo?: boolean;
  itens?: ItemDoMapa[];
}

/** Subpáginas das páginas do template (ex.: as seções da transparência), pelo endereço. */
const SUBPAGINAS = new Map(MENU_PRINCIPAL.filter((item) => item.subpaginas).map((item) => [item.href, item.subpaginas ?? []]));

function doTemplate(item: ItemDeMenu): ItemDoMapa {
  return { chave: item.href, rotulo: item.rotulo, href: item.href, itens: item.subpaginas?.map(doTemplate) };
}

/** O menu do órgão no mapa: os grupos viram títulos com os links embaixo. */
function doMenu(item: ItemPronto): ItemDoMapa {
  if (item.tipo === 'grupo') return { chave: item.id, rotulo: item.rotulo, itens: item.itens.map(doMenu) };
  return {
    chave: item.id,
    rotulo: item.rotulo,
    href: item.href,
    externo: item.externo,
    itens: item.externo ? undefined : SUBPAGINAS.get(item.href)?.map(doTemplate),
  };
}

function LinkDoMapa({ item, subpagina = false }: { item: ItemDoMapa; subpagina?: boolean }) {
  const classe = `group flex items-center justify-between gap-4 text-primaria-forte decoration-1 underline-offset-4 hover:underline ${
    subpagina ? 'py-2 font-medium' : 'py-3.5 font-semibold'
  }`;
  if (!item.href) return <p className={`text-tinta ${subpagina ? 'py-2 font-medium' : 'py-3.5 font-semibold'}`}>{item.rotulo}</p>;
  if (item.externo) {
    return (
      <a href={item.href} rel="noopener noreferrer" className={classe}>
        <span className="flex items-center gap-1.5">
          {item.rotulo}
          <Icone nome="externo" className="size-4 text-tinta-fraca" />
          <span className="sr-only">(site externo)</span>
        </span>
      </a>
    );
  }
  return (
    <Link href={item.href} className={classe}>
      {item.rotulo}
      <Icone nome="chevron-direita" className="size-4 text-tinta-fraca transition-transform duration-300 ease-mola group-hover:translate-x-0.5" />
    </Link>
  );
}

interface PaginaProps {
  params: Promise<{ host: string }>;
}

/**
 * Mapa do site: o menu do órgão (Fase 8b), as páginas institucionais e o que existe no
 * portal sem estar no menu (páginas do template que o órgão tirou do menu e páginas
 * próprias no ar), para nenhuma página ficar sem caminho.
 */
export default async function MapaDoSite({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const menu = await menuDaVitrine(orgao);
  const proprias = await paginasPropriasPublicadas(orgao.id);

  const noMenu = new Set(menu.flatMap((item) => (item.tipo === 'grupo' ? item.itens : [item])).map((link) => link.href));
  const fora: ItemDoMapa[] = [
    ...MENU_PRINCIPAL.filter((item) => !noMenu.has(item.href)).map(doTemplate),
    ...proprias.filter(({ slug }) => !noMenu.has(`/${slug}`)).map(({ slug, titulo }) => ({ chave: slug, rotulo: titulo, href: `/${slug}` })),
  ];
  const secoes = [
    { titulo: 'Navegação', itens: menu.map(doMenu) },
    { titulo: 'Institucional', itens: PAGINAS_INSTITUCIONAIS.map(doTemplate) },
    ...(fora.length > 0 ? [{ titulo: 'Outras páginas', itens: fora }] : []),
  ];

  return (
    <>
      <CabecalhoDaPagina titulo="Mapa do site" />
      <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
        {secoes.map((secao) => (
          <section key={secao.titulo} aria-label={secao.titulo} className="grow basis-72">
            <h2 className="font-serif text-2xl font-semibold text-tinta">{secao.titulo}</h2>
            <ul className="mt-4 divide-y divide-linha border-y border-linha">
              {secao.itens.map((item) => (
                <li key={item.chave}>
                  <LinkDoMapa item={item} />
                  {/* Os links de um grupo e as subpáginas (ex.: as seções da transparência) logo abaixo, recuados. */}
                  {item.itens && item.itens.length > 0 ? (
                    <ul className="mb-3 ml-1 border-l-2 border-linha pl-4">
                      {item.itens.map((subitem) => (
                        <li key={subitem.chave}>
                          <LinkDoMapa item={subitem} subpagina />
                          {subitem.itens && subitem.itens.length > 0 ? (
                            <ul className="mb-2 ml-1 border-l-2 border-linha pl-4">
                              {subitem.itens.map((subpagina) => (
                                <li key={subpagina.chave}>
                                  <LinkDoMapa item={subpagina} subpagina />
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
