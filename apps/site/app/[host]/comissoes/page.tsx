import { listarComissoes } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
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
      <CabecalhoDaPagina titulo="Comissões" />
      {comissoes.length === 0 ? (
        <p className="text-tinta-suave">As comissões serão publicadas em breve.</p>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          {comissoes.map((comissao) => (
            <section
              key={comissao.slug}
              aria-labelledby={`comissao-${comissao.slug}`}
              className="cartao grow basis-[26rem] p-6 sm:p-7"
            >
              {/* scroll-mt: o link do perfil do vereador (#comissao-...) não para embaixo da barra do menu. */}
              <h2 id={`comissao-${comissao.slug}`} className="scroll-mt-24 font-serif text-2xl leading-snug font-semibold text-tinta">
                {comissao.nome}
              </h2>
              {comissao.descricao ? <p className="mt-2 text-tinta-suave">{comissao.descricao}</p> : null}
              {comissao.membros.length > 0 ? (
                <dl className="mt-5 divide-y divide-linha border-t border-linha">
                  {comissao.membros.map((membro) => (
                    <div key={membro.vereador.slug} className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 py-3">
                      <dt className="w-32 shrink-0 text-sm font-semibold text-tinta-fraca">{FUNCAO_NA_COMISSAO[membro.funcao]}</dt>
                      <dd className="min-w-0 grow">
                        <Link href={`/vereadores/${membro.vereador.slug}`} className="link font-semibold">
                          {membro.vereador.nome}
                        </Link>
                        {membro.vereador.partido ? <span className="text-tinta-fraca"> ({membro.vereador.partido})</span> : null}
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
