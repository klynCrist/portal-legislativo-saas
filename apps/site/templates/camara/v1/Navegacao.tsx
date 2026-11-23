'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icone } from '@/components/Icone';
import type { ItemDeMenu } from './menu';

/**
 * Menu principal numa barra que gruda no topo (menos com a fonte grande: ver
 * globals.css). No celular vira uma gaveta que abre pela altura; Esc fecha e
 * devolve o foco ao botão.
 */
export function Navegacao({ itens }: { itens: ItemDeMenu[] }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') return;
      setAberto(false);
      botao.current?.focus();
    }
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [aberto]);

  return (
    <nav id="menu-principal" aria-label="Menu principal" tabIndex={-1} className="barra-menu a11y-hc-fundo nao-imprimir focus:outline-none">
      <div className="container-portal">
        <button
          ref={botao}
          type="button"
          className="flex min-h-12 w-full items-center gap-2 font-semibold text-tinta md:hidden"
          aria-expanded={aberto}
          aria-controls="lista-menu-principal"
          onClick={() => setAberto(!aberto)}
        >
          <Icone nome={aberto ? 'fechar' : 'menu'} />
          {aberto ? 'Fechar menu' : 'Menu'}
        </button>
        <div className="gaveta" data-aberta={aberto}>
          <div>
            <ul
              id="lista-menu-principal"
              className="flex max-h-[calc(100dvh-4rem)] flex-col overflow-y-auto pb-3 md:max-h-none md:flex-row md:flex-wrap md:overflow-visible md:pb-0"
            >
              {itens.map((item) => {
                const atual = item.href === '/' ? caminho === '/' : caminho.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={atual ? 'page' : undefined}
                      onClick={() => setAberto(false)}
                      className={`relative flex items-center justify-between gap-3 border-t border-linha py-3 font-semibold decoration-1 underline-offset-4 hover:underline md:border-0 md:px-3 md:py-3.5 ${
                        atual
                          ? 'pl-3 text-tinta before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-full before:bg-destaque md:before:hidden md:after:absolute md:after:inset-x-3 md:after:bottom-0 md:after:h-[3px] md:after:rounded-full md:after:bg-destaque'
                          : 'text-primaria-forte'
                      }`}
                    >
                      {item.rotulo}
                      <Icone nome="chevron-direita" className="size-4 text-tinta-fraca md:hidden" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </nav>
  );
}
