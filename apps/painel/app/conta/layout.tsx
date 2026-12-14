import type { ReactNode } from 'react';
import { Cabecalho } from '@/components/Cabecalho';
import { ehSuperAdmin, exigirSessao } from '@/lib/sessao';

/** Área da conta: não exige o 2FA, porque é aqui que ele é ativado. */
export default async function LayoutDaConta({ children }: Readonly<{ children: ReactNode }>) {
  const sessao = await exigirSessao();
  return (
    <>
      <Cabecalho
        titulo="Minha conta"
        usuario={{ nome: sessao.user.name, email: sessao.user.email }}
        superAdmin={ehSuperAdmin(sessao)}
      />
      <main id="conteudo" className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </>
  );
}
