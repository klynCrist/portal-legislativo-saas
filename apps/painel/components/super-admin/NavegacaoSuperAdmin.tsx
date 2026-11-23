'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITENS = [
  { href: '/super-admin', rotulo: 'Órgãos', atual: (caminho: string) => caminho === '/super-admin' || /^\/super-admin\/orgaos\/(?!novo(?:\/|$))/.test(caminho) },
  { href: '/super-admin/orgaos/novo', rotulo: 'Implantar órgão', atual: (caminho: string) => caminho === '/super-admin/orgaos/novo' },
];

/** Áreas do Super Admin. No celular, descem para uma linha própria abaixo da marca. */
export function NavegacaoSuperAdmin() {
  const caminho = usePathname();

  return (
    <nav aria-label="Áreas do Super Admin" className="order-last -mx-1 w-full sm:order-none sm:mx-0 sm:w-auto">
      <ul className="flex items-center gap-1">
        {ITENS.map((item) => {
          const atual = item.atual(caminho);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={atual ? 'page' : undefined}
                className={`inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca ${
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
