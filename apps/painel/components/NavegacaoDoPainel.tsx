'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface ItemDaNavegacao {
  href: string;
  rotulo: string;
}

/** Seções do Painel do Órgão. Cresce conforme os cadastros entram (vereadores, comissões...). */
export function NavegacaoDoPainel({ itens }: { itens: ItemDaNavegacao[] }) {
  const caminho = usePathname();
  return (
    <nav aria-label="Seções do painel" className="border-b border-gray-300 bg-white">
      <ul className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-1 px-4">
        {itens.map((item) => {
          const atual = item.href === '/' ? caminho === '/' : caminho === item.href || caminho.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={atual ? 'page' : undefined}
                className={`inline-block border-b-4 py-2 font-medium focus:outline-2 focus:outline-offset-2 focus:outline-blue-800 ${
                  atual ? 'border-blue-800 text-blue-900' : 'border-transparent text-gray-700 hover:text-gray-900 hover:underline'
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
