import { obterMesaDiretora } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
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
      <CabecalhoDaPagina titulo="Mesa Diretora" descricao={mandato ? <p>{mandato}</p> : undefined} />
      {mesa.length === 0 ? (
        <p className="text-tinta-suave">A composição da Mesa Diretora será publicada em breve.</p>
      ) : (
        <ul className="flex flex-wrap gap-4">
          {mesa.map((membro) => (
            <li key={membro.vereador.slug} className="cartao cartao-interativo group flex grow basis-72 items-center gap-4 p-4 sm:p-5">
              <FotoOuIniciais nome={membro.vereador.nome} foto={membro.vereador.fotoArquivo} url={membro.vereador.fotoUrl} tamanho={72} />
              <div className="min-w-0">
                <p className="rotulo text-primaria-forte">{membro.cargo}</p>
                <h2 className="mt-1 font-serif text-lg leading-snug font-semibold text-tinta">
                  <Link href={`/vereadores/${membro.vereador.slug}`} className="link-esticado decoration-1 underline-offset-4 group-hover:underline">
                    {membro.vereador.nome}
                  </Link>
                </h2>
                {membro.vereador.partido ? <p className="mt-0.5 text-sm text-tinta-fraca">{membro.vereador.partido}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
