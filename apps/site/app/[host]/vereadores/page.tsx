import { listarVereadores } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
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
      <CabecalhoDaPagina titulo="Vereadores" descricao={<p>Composição da Câmara e contatos dos gabinetes.</p>} />
      {vereadores.length === 0 ? (
        <p className="text-tinta-suave">A lista de vereadores será publicada em breve.</p>
      ) : (
        <ul className="flex flex-wrap gap-4">
          {vereadores.map((vereador) => (
            <li key={vereador.slug} className="cartao cartao-interativo group flex grow basis-72 items-center gap-4 p-4 sm:p-5">
              <FotoOuIniciais nome={vereador.nome} foto={vereador.fotoArquivo} url={vereador.fotoUrl} tamanho={72} />
              <div className="min-w-0">
                <h2 className="font-serif text-lg leading-snug font-semibold text-tinta">
                  <Link href={`/vereadores/${vereador.slug}`} className="link-esticado decoration-1 underline-offset-4 group-hover:underline">
                    {vereador.nome}
                  </Link>
                </h2>
                {vereador.partido ? <p className="mt-0.5 text-sm text-tinta-fraca">{vereador.partido}</p> : null}
                {vereador.cargoNaMesa ? <p className="selo mt-2 text-primaria-forte">{vereador.cargoNaMesa.cargo}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
