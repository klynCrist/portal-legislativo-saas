import type { Metadata } from 'next';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { CartaoAtendimento } from '@/components/CartaoAtendimento';
import { exigirOrgao } from '@/lib/orgao';
import { paragrafos } from '@/lib/texto';

export const metadata: Metadata = { title: 'A Câmara' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

export default async function Sobre({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const texto = paragrafos(orgao.textoSobre);

  return (
    <>
      <CabecalhoDaPagina titulo="A Câmara" />
      <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
        <div className="min-w-0 grow-[2] basis-[28rem]">
          <div className="max-w-3xl space-y-5 text-lg leading-relaxed text-tinta">
            {texto.length > 0 ? (
              texto.map((paragrafo) => <p key={paragrafo}>{paragrafo}</p>)
            ) : (
              <p className="text-tinta-suave">As informações institucionais da Câmara serão publicadas em breve.</p>
            )}
          </div>

          <section aria-labelledby="titulo-dados" className="mt-12 max-w-3xl">
            <h2 id="titulo-dados" className="font-serif text-2xl font-semibold text-tinta">
              Dados institucionais
            </h2>
            <dl className="mt-4 divide-y divide-linha border-y border-linha">
              <div className="flex flex-wrap gap-x-6 gap-y-0.5 py-3">
                <dt className="w-40 shrink-0 font-semibold text-tinta">Nome oficial</dt>
                <dd className="text-tinta-suave">{orgao.nomeOficial}</dd>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-0.5 py-3">
                <dt className="w-40 shrink-0 font-semibold text-tinta">CNPJ</dt>
                <dd className="text-tinta-suave tabular-nums">{orgao.cnpj}</dd>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-0.5 py-3">
                <dt className="w-40 shrink-0 font-semibold text-tinta">Município</dt>
                <dd className="text-tinta-suave">
                  {orgao.municipio}/{orgao.uf}
                </dd>
              </div>
            </dl>
          </section>
        </div>
        <CartaoAtendimento orgao={orgao} className="grow basis-72" />
      </div>
    </>
  );
}
