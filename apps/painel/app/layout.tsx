import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SkipLink } from '@portal/ui';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Painel', template: '%s | Painel' },
  robots: { index: false, follow: false },
};

// Cada página ou layout de seção define o próprio <main id="conteudo">, depois do cabeçalho.
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="bg-gray-50 text-gray-900 antialiased">
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
