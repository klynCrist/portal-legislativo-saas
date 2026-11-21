import { obterVereador } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FotoOuIniciais } from '@/components/FotoOuIniciais';
import { exigirOrgao, resolverOrgao } from '@/lib/orgao';
import { FUNCAO_NA_COMISSAO } from '@/lib/rotulos';
import { digitosDoTelefone, paragrafos } from '@/lib/texto';

interface PaginaProps {
  params: Promise<{ host: string; slug: string }>;
}

export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const { host, slug } = await params;
  const orgao = await resolverOrgao(host);
  const vereador = orgao ? await obterVereador(orgao.id, slug) : null;
  return vereador ? { title: vereador.nome } : {};
}

export default async function PaginaDoVereador({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const vereador = await obterVereador(orgao.id, (await params).slug);
  if (!vereador) notFound();
  const biografia = paragrafos(vereador.biografia);
  const temContato = vereador.email || vereador.telefone || vereador.gabinete;

  return (
    <>
      <Link href="/vereadores" className="text-sm text-primaria-forte underline">
        ← Vereadores
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-6">
        <FotoOuIniciais nome={vereador.nome} url={vereador.fotoUrl} tamanho={128} />
        <div>
          <h1 className="text-3xl font-bold">{vereador.nome}</h1>
          {vereador.partido ? <p className="mt-1 text-lg text-gray-700">{vereador.partido}</p> : null}
          {vereador.cargoNaMesa ? (
            <p className="mt-1 font-medium text-primaria-forte">
              {vereador.cargoNaMesa.cargo} da Mesa Diretora
              {vereador.cargoNaMesa.mandato ? ` (${vereador.cargoNaMesa.mandato})` : null}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-3">
        <div className="space-y-8 md:col-span-2">
          {biografia.length > 0 ? (
            <section aria-labelledby="titulo-biografia">
              <h2 id="titulo-biografia" className="text-xl font-semibold">
                Biografia
              </h2>
              <div className="mt-3 space-y-4 text-gray-800">
                {biografia.map((paragrafo) => (
                  <p key={paragrafo}>{paragrafo}</p>
                ))}
              </div>
            </section>
          ) : null}
          {vereador.comissoes.length > 0 ? (
            <section aria-labelledby="titulo-comissoes">
              <h2 id="titulo-comissoes" className="text-xl font-semibold">
                Comissões
              </h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-gray-800">
                {vereador.comissoes.map((participacao) => (
                  <li key={participacao.comissao.slug}>
                    <Link href="/comissoes" className="text-primaria-forte underline">
                      {participacao.comissao.nome}
                    </Link>{' '}
                    ({FUNCAO_NA_COMISSAO[participacao.funcao]})
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {temContato ? (
          <section aria-labelledby="titulo-contato" className="rounded-lg border border-gray-300 p-6">
            <h2 id="titulo-contato" className="text-xl font-semibold">
              Contato
            </h2>
            <dl className="mt-3 space-y-3 text-sm">
              {vereador.email ? (
                <div>
                  <dt className="font-medium">E-mail</dt>
                  <dd>
                    <a href={`mailto:${vereador.email}`} className="break-all text-primaria-forte underline">
                      {vereador.email}
                    </a>
                  </dd>
                </div>
              ) : null}
              {vereador.telefone ? (
                <div>
                  <dt className="font-medium">Telefone</dt>
                  <dd>
                    <a href={`tel:+55${digitosDoTelefone(vereador.telefone)}`} className="text-primaria-forte underline">
                      {vereador.telefone}
                    </a>
                  </dd>
                </div>
              ) : null}
              {vereador.gabinete ? (
                <div>
                  <dt className="font-medium">Gabinete</dt>
                  <dd>{vereador.gabinete}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        ) : null}
      </div>
    </>
  );
}
