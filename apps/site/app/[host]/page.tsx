import Link from 'next/link';
import { CartaoAtendimento } from '@/components/CartaoAtendimento';
import { exigirOrgao } from '@/lib/orgao';
import { paragrafos } from '@/lib/texto';

interface PaginaProps {
  params: Promise<{ host: string }>;
}

export default async function Inicio({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const [resumo] = paragrafos(orgao.textoSobre);

  return (
    <>
      <section aria-labelledby="titulo-inicio" className="a11y-hc-fundo rounded-lg bg-primaria px-6 py-10 text-primaria-texto">
        <h1 id="titulo-inicio" className="text-3xl font-bold sm:text-4xl">
          {orgao.nomeOficial}
        </h1>
        <p className="mt-2 text-lg">
          Poder Legislativo do município de {orgao.municipio}/{orgao.uf}
        </p>
      </section>

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        <section aria-labelledby="titulo-sobre" className="rounded-lg border border-gray-300 p-6 md:col-span-2">
          <h2 id="titulo-sobre" className="text-xl font-semibold">
            Sobre a Câmara
          </h2>
          <p className="mt-3 text-gray-800">{resumo ?? 'As informações institucionais da Câmara serão publicadas em breve.'}</p>
          <Link href="/sobre" className="mt-4 inline-block font-medium text-primaria-forte underline">
            Conheça a Câmara
          </Link>
        </section>
        <CartaoAtendimento orgao={orgao} />
      </div>
    </>
  );
}
