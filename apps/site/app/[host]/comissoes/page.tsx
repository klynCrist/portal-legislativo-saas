import { listarComissoes } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { exigirOrgao } from '@/lib/orgao';
import { FUNCAO_NA_COMISSAO } from '@/lib/rotulos';

export const metadata: Metadata = { title: 'Comissões' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

export default async function Comissoes({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const comissoes = await listarComissoes(orgao.id);

  return (
    <>
      <h1 className="text-3xl font-bold">Comissões</h1>
      {comissoes.length === 0 ? (
        <p className="mt-6 text-gray-800">As comissões serão publicadas em breve.</p>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {comissoes.map((comissao) => (
            <section key={comissao.slug} aria-labelledby={`comissao-${comissao.slug}`} className="rounded-lg border border-gray-300 p-6">
              <h2 id={`comissao-${comissao.slug}`} className="text-xl font-semibold">
                {comissao.nome}
              </h2>
              {comissao.descricao ? <p className="mt-2 text-gray-800">{comissao.descricao}</p> : null}
              {comissao.membros.length > 0 ? (
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  {comissao.membros.map((membro) => (
                    <div key={membro.vereador.slug} className="contents">
                      <dt className="font-medium text-gray-900">{FUNCAO_NA_COMISSAO[membro.funcao]}</dt>
                      <dd>
                        <Link href={`/vereadores/${membro.vereador.slug}`} className="text-primaria-forte underline">
                          {membro.vereador.nome}
                        </Link>
                        {membro.vereador.partido ? <span className="text-gray-700"> ({membro.vereador.partido})</span> : null}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
