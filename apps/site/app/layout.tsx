import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SCRIPT_PREFERENCIAS } from '@/lib/preferencias';
import './globals.css';

export const metadata: Metadata = {
  title: 'Portal',
};

// A casca de cada órgão (atalhos, cabeçalho, rodapé) fica no layout de [host].
// `suppressHydrationWarning`: o script do <head> marca o <html> com as preferências antes do React.
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: texto fixo do próprio código, sem dado externo; precisa rodar antes da primeira pintura. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_PREFERENCIAS }} />
      </head>
      <body className="bg-white text-gray-900 antialiased">{children}</body>
    </html>
  );
}
