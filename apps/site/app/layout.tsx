import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SkipLink } from '@portal/ui';
import './globals.css';

export const metadata: Metadata = {
  title: 'Portal',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="bg-white text-gray-900 antialiased">
        <SkipLink />
        <main id="conteudo">{children}</main>
      </body>
    </html>
  );
}
