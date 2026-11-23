'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

interface ItemDaNavegacao {
  href: string;
  rotulo: string;
}

/**
 * Seções do Painel do Órgão (o layout só passa as de administração para responsável
 * e administradores). Barra translúcida grudada no topo; no celular, as seções
 * correm para o lado e a atual entra na tela sozinha.
 */
export function NavegacaoDoPainel({ itens }: { itens: ItemDaNavegacao[] }) {
  const caminho = usePathname();
  const lista = useRef<HTMLUListElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: roda de novo a cada página, para trazer a seção atual para a tela.
  useEffect(() => {
    const atual = lista.current?.querySelector<HTMLElement>('[aria-current="page"]');
    // `nearest`: só rola a lista de seções, nunca a página.
    atual?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [caminho]);

  return (
    <nav
      aria-label="Seções do painel"
      className="material sticky top-0 z-30 border-b border-linha bg-white/85 backdrop-blur-xl backdrop-saturate-150"
    >
      <ul
        ref={lista}
        className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {itens.map((item) => {
          const atual = item.href === '/' ? caminho === '/' : caminho === item.href || caminho.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={atual ? 'page' : undefined}
                className={`inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca ${
                  atual ? 'bg-stone-100 text-tinta' : 'text-tinta-suave hover:bg-papel hover:text-tinta'
                }`}
              >
                {item.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
