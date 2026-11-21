'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import type { ItemDeMenu } from './menu';

export function Navegacao({ itens }: { itens: ItemDeMenu[] }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);

  return (
    <nav id="menu-principal" aria-label="Menu principal" tabIndex={-1} className="focus:outline-none">
      <button
        type="button"
        className="mb-2 rounded border border-gray-400 px-3 py-1 font-medium md:hidden"
        aria-expanded={aberto}
        aria-controls="lista-menu-principal"
        onClick={() => setAberto(!aberto)}
      >
        {aberto ? 'Fechar menu' : 'Menu'}
      </button>
      <ul id="lista-menu-principal" className={`${aberto ? 'flex' : 'hidden'} flex-col gap-1 md:flex md:flex-row md:flex-wrap md:gap-x-6 md:gap-y-1`}>
        {itens.map((item) => {
          const atual = item.href === '/' ? caminho === '/' : caminho.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={atual ? 'page' : undefined}
                onClick={() => setAberto(false)}
                className={`block py-2 font-medium text-primaria-forte hover:underline focus:outline-2 focus:outline-offset-2 ${
                  atual ? 'underline decoration-destaque decoration-4 underline-offset-8' : ''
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
