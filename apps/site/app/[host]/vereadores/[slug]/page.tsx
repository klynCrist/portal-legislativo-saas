import { obterVereador } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { FotoOuIniciais } from '@/components/FotoOuIniciais';
import { Icone } from '@/components/Icone';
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

const ROTULO = 'flex items-center gap-2 text-sm font-semibold text-tinta';

export default async function PaginaDoVereador({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const vereador = await obterVereador(orgao.id, (await params).slug);
  if (!vereador) notFound();
  const biografia = paragrafos(vereador.biografia);
  const temContato = vereador.email || vereador.telefone || vereador.gabinete;

  return (
    <>
      <CabecalhoDaPagina
        titulo={vereador.nome}
        trilha={[{ href: '/vereadores', rotulo: 'Vereadores' }]}
        midia={<FotoOuIniciais nome={vereador.nome} foto={vereador.fotoArquivo} url={vereador.fotoUrl} tamanho={120} prioridade />}
        descricao={
          vereador.partido || vereador.cargoNaMesa ? (
            <>
              {vereador.partido ? <p>{vereador.partido}</p> : null}
              {vereador.cargoNaMesa ? (
                <p className="text-base font-semibold text-primaria-forte">
                  {vereador.cargoNaMesa.cargo} da Mesa Diretora
                  {vereador.cargoNaMesa.mandato ? ` (${vereador.cargoNaMesa.mandato})` : null}
                </p>
              ) : null}
            </>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
        <div className="min-w-0 grow-[2] basis-[28rem] space-y-10">
          {biografia.length > 0 ? (
            <section aria-labelledby="titulo-biografia">
              <h2 id="titulo-biografia" className="font-serif text-2xl font-semibold text-tinta">
                Biografia
              </h2>
              <div className="mt-4 max-w-3xl space-y-4 text-lg leading-relaxed text-tinta">
                {biografia.map((paragrafo) => (
                  <p key={paragrafo}>{paragrafo}</p>
                ))}
              </div>
            </section>
          ) : null}
          {vereador.comissoes.length > 0 ? (
            <section aria-labelledby="titulo-comissoes">
              <h2 id="titulo-comissoes" className="font-serif text-2xl font-semibold text-tinta">
                Comissões
              </h2>
              <ul className="mt-4 max-w-3xl divide-y divide-linha border-y border-linha">
                {vereador.comissoes.map((participacao) => (
                  <li key={participacao.comissao.slug} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3.5">
                    <Link href={`/comissoes#comissao-${participacao.comissao.slug}`} className="link font-semibold">
                      {participacao.comissao.nome}
                    </Link>
                    <span className="selo text-tinta-suave">{FUNCAO_NA_COMISSAO[participacao.funcao]}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {biografia.length === 0 && vereador.comissoes.length === 0 ? (
            <p className="text-tinta-suave">A biografia e as comissões serão publicadas em breve.</p>
          ) : null}
        </div>

        {temContato ? (
          <section aria-labelledby="titulo-contato" className="cartao grow basis-72 p-6 sm:p-7">
            <h2 id="titulo-contato" className="font-serif text-xl font-semibold text-tinta">
              Contato
            </h2>
            <dl className="mt-5 space-y-4">
              {vereador.email ? (
                <div>
                  <dt className={ROTULO}>
                    <Icone nome="email" className="size-4 text-primaria-forte" />
                    E-mail
                  </dt>
                  <dd className="mt-0.5 pl-6">
                    <a href={`mailto:${vereador.email}`} className="link break-all">
                      {vereador.email}
                    </a>
                  </dd>
                </div>
              ) : null}
              {vereador.telefone ? (
                <div>
                  <dt className={ROTULO}>
                    <Icone nome="telefone" className="size-4 text-primaria-forte" />
                    Telefone
                  </dt>
                  <dd className="mt-0.5 pl-6">
                    <a href={`tel:+55${digitosDoTelefone(vereador.telefone)}`} className="link">
                      {vereador.telefone}
                    </a>
                  </dd>
                </div>
              ) : null}
              {vereador.gabinete ? (
                <div>
                  <dt className={ROTULO}>
                    <Icone nome="local" className="size-4 text-primaria-forte" />
                    Gabinete
                  </dt>
                  <dd className="mt-0.5 pl-6 text-tinta-suave">{vereador.gabinete}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        ) : null}
      </div>
    </>
  );
}
