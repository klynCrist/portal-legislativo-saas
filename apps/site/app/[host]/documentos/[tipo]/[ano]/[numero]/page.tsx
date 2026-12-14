import { obterDocumento } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
import { complementoDoLink, linkDoArquivo } from '@/lib/arquivos';
import { dataCivilPorExtenso } from '@/lib/datas';
import { tituloDoDocumento } from '@/lib/documentos';
import { resolverOrgao } from '@/lib/orgao';
import { inteiroPositivo } from '@/lib/parametros';

interface PaginaProps {
  params: Promise<{ host: string; tipo: string; ano: string; numero: string }>;
}

/** Órgão e documento do endereço; memorizado para os metadados e a página consultarem uma vez só. */
const carregar = cache(async (host: string, tipo: string, ano: string, numero: string) => {
  const orgao = await resolverOrgao(host);
  const anoDoDocumento = inteiroPositivo(ano);
  const numeroDoDocumento = inteiroPositivo(numero);
  // Portal bloqueado: nada do documento é buscado (o layout mostra a página de indisponível).
  if (!orgao || orgao.bloqueado || !anoDoDocumento || !numeroDoDocumento) return null;
  const documento = await obterDocumento(orgao.id, tipo, anoDoDocumento, numeroDoDocumento);
  return documento ? { orgao, documento } : null;
});

export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const { host, tipo, ano, numero } = await params;
  const encontrado = await carregar(host, tipo, ano, numero);
  if (!encontrado) return {};
  const { documento } = encontrado;
  return { title: tituloDoDocumento({ ...documento, tipo: documento.tipo.nome }), description: documento.ementa };
}

const LINHA = 'flex flex-wrap gap-x-6 gap-y-0.5 py-3';
const TERMO = 'w-28 shrink-0 font-semibold text-tinta';

export default async function PaginaDoDocumento({ params }: PaginaProps) {
  const { host, tipo, ano, numero } = await params;
  const encontrado = await carregar(host, tipo, ano, numero);
  if (!encontrado) notFound();
  const { documento } = encontrado;
  const titulo = tituloDoDocumento({ ...documento, tipo: documento.tipo.nome });
  const link = linkDoArquivo(documento.arquivo, {
    url: documento.arquivoUrl,
    formato: documento.arquivoFormato,
    bytes: documento.arquivoBytes,
  });
  const complemento = link ? complementoDoLink(link) : null;

  return (
    <article>
      <CabecalhoDaPagina
        titulo={titulo}
        trilha={[{ href: '/documentos', rotulo: 'Documentos legislativos' }]}
        sobretitulo={documento.tipo.nome}
        descricao={<p>{documento.ementa}</p>}
      />

      <div className="flex max-w-5xl flex-wrap items-start gap-x-12 gap-y-10">
        <dl className="min-w-0 grow-[3] basis-96 divide-y divide-linha border-y border-linha">
          <div className={LINHA}>
            <dt className={TERMO}>Tipo</dt>
            <dd>
              <Link href={`/documentos?tipo=${documento.tipo.slug}`} className="link">
                {documento.tipo.nome}
              </Link>
            </dd>
          </div>
          <div className={LINHA}>
            <dt className={TERMO}>Data</dt>
            <dd className="text-tinta-suave">
              <time dateTime={documento.data.toISOString().slice(0, 10)}>{dataCivilPorExtenso(documento.data)}</time>
            </dd>
          </div>
          {documento.autoria ? (
            <div className={LINHA}>
              <dt className={TERMO}>Autoria</dt>
              <dd className="text-tinta-suave">{documento.autoria}</dd>
            </div>
          ) : null}
          {documento.situacao ? (
            <div className={LINHA}>
              <dt className={TERMO}>Situação</dt>
              <dd className="text-tinta-suave">{documento.situacao}</dd>
            </div>
          ) : null}
        </dl>

        <section aria-labelledby="titulo-texto-integral" className="cartao grow-[2] basis-72 p-6 sm:p-7">
          <h2 id="titulo-texto-integral" className="font-serif text-xl font-semibold text-tinta">
            Texto integral
          </h2>
          {link ? (
            <>
              <p className="mt-4">
                <a href={link.href} className="botao botao-primario w-full">
                  <Icone nome={link.site ? 'externo' : 'download'} className="size-4" />
                  {link.site ? 'Ler o texto integral' : 'Baixar o texto integral'}
                  <span className="sr-only"> de {titulo}</span>
                </a>
              </p>
              {complemento ? <p className="mt-2 text-center text-sm text-tinta-fraca">{complemento}</p> : null}
            </>
          ) : (
            <p className="mt-3 text-tinta-suave">O texto integral deste documento ainda não foi publicado no portal.</p>
          )}
        </section>
      </div>
    </article>
  );
}
