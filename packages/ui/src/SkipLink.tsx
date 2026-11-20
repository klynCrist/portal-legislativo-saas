import type { ReactNode } from 'react';

interface SkipLinkProps {
  href?: string;
  children?: ReactNode;
}

/** Link "pular para o conteúdo": invisível até receber foco pelo teclado. */
export function SkipLink({ href = '#conteudo', children = 'Ir para o conteúdo' }: SkipLinkProps) {
  return (
    <a
      href={href}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-gray-900 focus:shadow-lg focus:outline-2 focus:outline-offset-2"
    >
      {children}
    </a>
  );
}
