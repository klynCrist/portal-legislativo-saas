import { obterPrisma } from '@portal/db';
import { Icone } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { TelaDeEntrada } from '@/components/TelaDeEntrada';
import { definirOrgaoAtivo, sair } from '@/lib/acoes-sessao';
import { ehSuperAdmin, exigirSessao } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Escolher órgão' };

export default async function SelecionarOrgao() {
  const sessao = await exigirSessao();
  const superAdmin = ehSuperAdmin(sessao);
  const vinculos = await obterPrisma().member.findMany({
    where: { userId: sessao.user.id },
    select: { organization: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'asc' },
  });

  if (vinculos.length === 0 && superAdmin) redirect('/super-admin');

  return (
    <TelaDeEntrada
      titulo="Escolha o órgão"
      descricao={
        vinculos.length === 0
          ? 'Sua conta ainda não está vinculada a nenhum órgão. Fale com a equipe WWS.'
          : 'Escolha em qual órgão você vai trabalhar agora.'
      }
      rodape={
        <>
          {superAdmin ? (
            <Link href="/super-admin" className="rounded text-marca underline decoration-marca/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca">
              Ir para o Super Admin
            </Link>
          ) : null}
          <form action={sair}>
            <button type="submit" className="rounded text-marca underline decoration-marca/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca">
              Sair
            </button>
          </form>
        </>
      }
    >
      {vinculos.length > 0 ? (
        <ul className="mt-5 space-y-2">
          {vinculos.map(({ organization }) => (
            <li key={organization.id}>
              <form action={definirOrgaoAtivo}>
                <input type="hidden" name="orgaoId" value={organization.id} />
                <button
                  type="submit"
                  className="group flex min-h-12 w-full items-center gap-3 rounded-lg border border-linha-media bg-white px-4 py-2.5 text-left text-sm font-semibold text-tinta transition-colors hover:border-marca hover:bg-marca-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
                >
                  <Icone nome="camara" className="size-5 text-tinta-fraca group-hover:text-marca" />
                  <span className="min-w-0 grow">{organization.name}</span>
                  <Icone nome="chevron-direita" className="size-4 text-tinta-fraca transition-transform group-hover:translate-x-0.5" />
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : null}
    </TelaDeEntrada>
  );
}
