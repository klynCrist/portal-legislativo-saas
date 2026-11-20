import { obterPrisma } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Botao } from '@/components/ui';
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
    <main id="conteudo" className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold">Escolha o órgão</h1>
      {vinculos.length === 0 ? (
        <p className="mt-4 text-gray-700">
          Sua conta ainda não está vinculada a nenhum órgão. Fale com a equipe WWS.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {vinculos.map(({ organization }) => (
            <li key={organization.id}>
              <form action={definirOrgaoAtivo}>
                <input type="hidden" name="orgaoId" value={organization.id} />
                <Botao variante="secundario" className="w-full justify-start">
                  {organization.name}
                </Botao>
              </form>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-8 flex items-center gap-6 text-sm">
        {superAdmin ? (
          <Link href="/super-admin" className="underline">
            Ir para o Super Admin
          </Link>
        ) : null}
        <form action={sair}>
          <button type="submit" className="underline">
            Sair
          </button>
        </form>
      </div>
    </main>
  );
}
