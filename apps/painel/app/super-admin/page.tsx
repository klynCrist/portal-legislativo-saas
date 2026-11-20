import { obterPrismaPlataforma } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { STATUS_CONTRATO } from '@/lib/contrato';
import { exigirSuperAdmin } from '@/lib/sessao';

// A metadata é resolvida à parte do layout: sem a checagem aqui, o título vazaria no 404.
export async function generateMetadata(): Promise<Metadata> {
  await exigirSuperAdmin();
  return { title: 'Super Admin' };
}

export default async function ListaDeOrgaos() {
  await exigirSuperAdmin();
  const orgaos = await obterPrismaPlataforma().organization.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      config: { select: { municipio: true, uf: true } },
      contratos: { orderBy: { criadoEm: 'desc' }, take: 1, select: { status: true } },
      _count: { select: { members: true, dominios: true } },
    },
  });
  const dominioVitrines = process.env.DOMINIO_VITRINES ?? '<vitrines>';

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Órgãos</h1>
        <Link
          href="/super-admin/orgaos/novo"
          className="rounded-md bg-blue-800 px-4 py-2 font-medium text-white hover:bg-blue-900 focus:outline-2 focus:outline-offset-2 focus:outline-blue-800"
        >
          Implantar órgão
        </Link>
      </div>

      {orgaos.length === 0 ? (
        <p className="mt-6 text-gray-700">Nenhum órgão implantado ainda.</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-md border border-gray-300 bg-white">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Órgãos implantados</caption>
            <thead className="border-b border-gray-300 bg-gray-100">
              <tr>
                <th scope="col" className="px-4 py-2">Órgão</th>
                <th scope="col" className="px-4 py-2">Endereço padrão</th>
                <th scope="col" className="px-4 py-2">Contrato</th>
                <th scope="col" className="px-4 py-2">Membros</th>
                <th scope="col" className="px-4 py-2">Domínios</th>
              </tr>
            </thead>
            <tbody>
              {orgaos.map((orgao) => {
                const status = orgao.contratos[0]?.status;
                return (
                  <tr key={orgao.id} className="border-b border-gray-200 last:border-0">
                    <td className="px-4 py-2">
                      <Link href={`/super-admin/orgaos/${orgao.id}`} className="font-medium underline">
                        {orgao.name}
                      </Link>
                      {orgao.config ? (
                        <span className="block text-gray-600">
                          {orgao.config.municipio}/{orgao.config.uf}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-2 font-mono">
                      {orgao.slug}.{dominioVitrines}
                    </td>
                    <td className="px-4 py-2">
                      {status ? (
                        <span className={`rounded px-2 py-0.5 ${STATUS_CONTRATO[status].classe}`}>
                          {STATUS_CONTRATO[status].rotulo}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-2">{orgao._count.members}</td>
                    <td className="px-4 py-2">{orgao._count.dominios}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
