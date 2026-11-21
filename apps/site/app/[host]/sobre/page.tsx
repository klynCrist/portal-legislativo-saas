import type { Metadata } from 'next';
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
      <h1 className="text-3xl font-bold">A Câmara</h1>
      <div className="mt-6 grid gap-8 md:grid-cols-3">
        <div className="space-y-4 text-gray-800 md:col-span-2">
          {texto.length > 0 ? (
            texto.map((paragrafo) => <p key={paragrafo}>{paragrafo}</p>)
          ) : (
            <p>As informações institucionais da Câmara serão publicadas em breve.</p>
          )}

          <section aria-labelledby="titulo-dados" className="pt-4">
            <h2 id="titulo-dados" className="text-xl font-semibold text-gray-900">
              Dados institucionais
            </h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
              <dt className="font-medium text-gray-900">Nome oficial</dt>
              <dd>{orgao.nomeOficial}</dd>
              <dt className="font-medium text-gray-900">CNPJ</dt>
              <dd>{orgao.cnpj}</dd>
              <dt className="font-medium text-gray-900">Município</dt>
              <dd>
                {orgao.municipio}/{orgao.uf}
              </dd>
            </dl>
          </section>
        </div>
        <CartaoAtendimento orgao={orgao} />
      </div>
    </>
  );
}
