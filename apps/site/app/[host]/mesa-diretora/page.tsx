import { obterMesaDiretora } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { FotoOuIniciais } from '@/components/FotoOuIniciais';
import { exigirOrgao } from '@/lib/orgao';

export const metadata: Metadata = { title: 'Mesa Diretora' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

export default async function MesaDiretora({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const mesa = await obterMesaDiretora(orgao.id);
  const mandato = mesa.find((membro) => membro.mandato)?.mandato;

  return (
    <>
      <h1 className="text-3xl font-bold">Mesa Diretora</h1>
      {mandato ? <p className="mt-2 text-gray-700">{mandato}</p> : null}
      {mesa.length === 0 ? (
        <p className="mt-6 text-gray-800">A composição da Mesa Diretora será publicada em breve.</p>
      ) : (
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {mesa.map((membro) => (
            <li key={membro.vereador.slug} className="flex items-center gap-4 rounded-lg border border-gray-300 p-4">
              <FotoOuIniciais nome={membro.vereador.nome} url={membro.vereador.fotoUrl} tamanho={72} />
              <div>
                <p className="text-sm font-medium text-primaria-forte">{membro.cargo}</p>
                <h2 className="text-lg font-semibold">
                  <Link href={`/vereadores/${membro.vereador.slug}`} className="hover:underline focus:outline-2 focus:outline-offset-2">
                    {membro.vereador.nome}
                  </Link>
                </h2>
                {membro.vereador.partido ? <p className="text-sm text-gray-700">{membro.vereador.partido}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
