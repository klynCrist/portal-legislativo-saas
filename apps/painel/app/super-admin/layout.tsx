import type { ReactNode } from 'react';
import { MarcaDaArea } from '@/components/Brasao';
import { Casca } from '@/components/casca/Casca';
import { exigirSuperAdmin } from '@/lib/sessao';

// Sem `metadata` aqui: quem não é super admin recebe 404, e o título não pode revelar a área.
// As páginas usam `generateMetadata` com `exigirSuperAdmin` pelo mesmo motivo.
// Cada página e Server Action do Super Admin também chama `exigirSuperAdmin`:
// o layout não é reexecutado em toda navegação.
export default async function LayoutSuperAdmin({ children }: Readonly<{ children: ReactNode }>) {
  const sessao = await exigirSuperAdmin();
  return (
    <Casca
      marca={{ nome: 'Super Admin', subtitulo: 'Equipe WWS', midia: <MarcaDaArea />, href: '/super-admin' }}
      grupos={[
        {
          titulo: 'Plataforma',
          itens: [
            {
              href: '/super-admin',
              rotulo: 'Órgãos',
              icone: 'camara',
              exato: true,
              prefixos: ['/super-admin/orgaos/'],
              excluir: ['/super-admin/orgaos/novo'],
            },
            { href: '/super-admin/orgaos/novo', rotulo: 'Implantar órgão', icone: 'mais' },
            { href: '/super-admin/acessos', rotulo: 'Acessos', icone: 'escudo' },
          ],
        },
      ]}
      rotuloDoMenu="Áreas do Super Admin"
      usuario={{ nome: sessao.user.name, email: sessao.user.email }}
    >
      {children}
    </Casca>
  );
}
