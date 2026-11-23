import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SkipLink } from '@portal/ui';
import { fonteTexto, fonteTitulo } from '@/components/fontes';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Painel', template: '%s | Painel' },
  robots: { index: false, follow: false },
};

// Cada página ou layout de seção define o próprio <main id="conteudo">, depois do cabeçalho.
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${fonteTexto.variable} ${fonteTitulo.variable}`}>
      <body className="bg-papel font-texto text-tinta antialiased">
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
