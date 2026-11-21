import { listarVereadores } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { FotoOuIniciais } from '@/components/FotoOuIniciais';
import { exigirOrgao } from '@/lib/orgao';

export const metadata: Metadata = { title: 'Vereadores' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

export default async function Vereadores({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const vereadores = await listarVereadores(orgao.id);

  return (
    <>
      <h1 className="text-3xl font-bold">Vereadores</h1>
      {vereadores.length === 0 ? (
        <p className="mt-6 text-gray-800">A lista de vereadores será publicada em breve.</p>
      ) : (
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {vereadores.map((vereador) => (
            <li key={vereador.slug} className="flex items-center gap-4 rounded-lg border border-gray-300 p-4">
              <FotoOuIniciais nome={vereador.nome} url={vereador.fotoUrl} tamanho={72} />
              <div>
                <h2 className="text-lg font-semibold">
                  <Link href={`/vereadores/${vereador.slug}`} className="hover:underline focus:outline-2 focus:outline-offset-2">
                    {vereador.nome}
                  </Link>
                </h2>
                {vereador.partido ? <p className="text-sm text-gray-700">{vereador.partido}</p> : null}
                {vereador.cargoNaMesa ? (
                  <p className="mt-1 text-sm font-medium text-primaria-forte">{vereador.cargoNaMesa.cargo}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
