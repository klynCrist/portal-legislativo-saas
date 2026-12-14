'use client';

import { Icone, type NomeDoIcone } from '@portal/ui';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef } from 'react';

export interface ItemDoMenu {
  href: string;
  rotulo: string;
  icone: NomeDoIcone;
  /** Só o endereço exato marca o item (ex.: o Início, em "/"). */
  exato?: boolean;
  /** Outros começos de endereço que também marcam o item. */
  prefixos?: string[];
  /** Endereços que não marcam o item, mesmo começando igual (ex.: "Implantar órgão"). */
  excluir?: string[];
}

export interface GrupoDoMenu {
  titulo?: string;
  itens: ItemDoMenu[];
}

function comeca(caminho: string, base: string): boolean {
  return caminho === base || caminho.startsWith(`${base}/`);
}

function itemAtual(item: ItemDoMenu, caminho: string): boolean {
  if (item.excluir?.some((base) => comeca(caminho, base))) return false;
  if (item.prefixos?.some((base) => caminho.startsWith(base))) return true;
  if (item.exato || item.href === '/') return caminho === item.href;
  return comeca(caminho, item.href);
}

/**
 * Sinal de carregamento ao lado do item clicado, enquanto a página nova chega. Fica sempre
 * no lugar (só a opacidade muda): o rótulo não pula.
 */
function SinalDeCarregamento() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={`ml-auto size-3.5 shrink-0 rounded-full border-2 border-current border-r-transparent transition-opacity duration-150 motion-safe:animate-spin ${
        pending ? 'opacity-70' : 'opacity-0'
      }`}
    />
  );
}

/**
 * Seções do painel, em grupos (Conteúdo, Câmara, Atendimento...). Cada grupo é uma lista
 * com o nome do grupo como rótulo; o item da página atual leva `aria-current`.
 */
export function MenuLateral({ grupos, rotulo }: { grupos: GrupoDoMenu[]; rotulo: string }) {
  const caminho = usePathname();
  const id = useId();
  const menu = useRef<HTMLElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: roda a cada página, para a seção atual aparecer na barra.
  useEffect(() => {
    // `nearest`: em tela baixa, só a barra rola até a seção atual; a página fica onde está.
    menu.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
  }, [caminho]);

  return (
    <nav ref={menu} aria-label={rotulo} className="space-y-5 lg:space-y-4">
      {grupos.map((grupo, indice) => {
        const idDoGrupo = `${id}-grupo-${indice}`;
        return (
          <div key={grupo.titulo ?? indice}>
            {grupo.titulo ? (
              <p id={idDoGrupo} className="mb-1 px-3 text-xs font-semibold tracking-[0.06em] text-tinta-fraca uppercase">
                {grupo.titulo}
              </p>
            ) : null}
            <ul aria-labelledby={grupo.titulo ? idDoGrupo : undefined} className="space-y-px">
              {grupo.itens.map((item) => {
                const atual = itemAtual(item, caminho);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={atual ? 'page' : undefined}
                      className={`group flex min-h-10 items-center gap-3 rounded-lg px-3 py-1.5 text-sm lg:min-h-8 lg:py-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca ${
                        atual
                          ? 'bg-marca-suave font-semibold text-marca'
                          : 'font-medium text-tinta-suave hover:bg-stone-100 hover:text-tinta'
                      }`}
                    >
                      <Icone
                        nome={item.icone}
                        className={`size-[1.125rem] ${atual ? 'text-marca' : 'text-tinta-fraca group-hover:text-tinta-suave'}`}
                      />
                      <span className="min-w-0 truncate">{item.rotulo}</span>
                      <SinalDeCarregamento />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
