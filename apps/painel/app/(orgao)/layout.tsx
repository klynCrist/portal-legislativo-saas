import { obterPrisma } from '@portal/db';
import type { ReactNode } from 'react';
import { Cabecalho } from '@/components/Cabecalho';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { ehSuperAdmin, exigirOrgaoAtivo } from '@/lib/sessao';

/** Área do órgão: topo com o brasão e o nome do órgão ativo (white-label). */
export default async function LayoutDoOrgao({ children }: Readonly<{ children: ReactNode }>) {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const [marca, totalDeVinculos] = await Promise.all([
    obterMarcaDoOrgao(orgaoId),
    obterPrisma().member.count({ where: { userId: sessao.user.id } }),
  ]);

  return (
    <>
      <Cabecalho
        marca={marca}
        titulo="Painel"
        usuario={{ nome: sessao.user.name, email: sessao.user.email }}
        trocarOrgao={totalDeVinculos > 1}
        superAdmin={ehSuperAdmin(sessao)}
      />
      <main id="conteudo" className="mx-auto max-w-5xl px-4 py-8">
        {children}
      </main>
    </>
  );
}
