import type { ReactNode } from 'react';
import { CabecalhoSuperAdmin } from '@/components/super-admin/CabecalhoSuperAdmin';
import { exigirSuperAdmin } from '@/lib/sessao';

// Sem `metadata` aqui: quem não é super admin recebe 404, e o título não pode revelar a área.
// As páginas usam `generateMetadata` com `exigirSuperAdmin` pelo mesmo motivo.
// Cada página e Server Action do Super Admin também chama `exigirSuperAdmin`:
// o layout não é reexecutado em toda navegação.
export default async function LayoutSuperAdmin({ children }: Readonly<{ children: ReactNode }>) {
  const sessao = await exigirSuperAdmin();
  return (
    <div className="min-h-screen">
      <CabecalhoSuperAdmin usuario={{ nome: sessao.user.name, email: sessao.user.email }} />
      <main id="conteudo" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
    </div>
  );
}
