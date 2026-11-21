import { obterDocumento } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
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
  if (!orgao || !anoDoDocumento || !numeroDoDocumento) return null;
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
    <article className="max-w-3xl">
      <Link href="/documentos" className="text-sm text-primaria-forte underline">
        ← Documentos legislativos
      </Link>
      <h1 className="mt-4 text-3xl font-bold">{titulo}</h1>
      <p className="mt-4 text-lg text-gray-800">{documento.ementa}</p>

      <dl className="mt-6 grid gap-x-6 gap-y-2 rounded-lg border border-gray-300 p-5 sm:grid-cols-[auto_1fr]">
        <dt className="font-medium text-gray-900">Tipo</dt>
        <dd>
          <Link href={`/documentos?tipo=${documento.tipo.slug}`} className="text-primaria-forte underline">
            {documento.tipo.nome}
          </Link>
        </dd>
        <dt className="font-medium text-gray-900">Data</dt>
        <dd>
          <time dateTime={documento.data.toISOString().slice(0, 10)}>{dataCivilPorExtenso(documento.data)}</time>
        </dd>
        {documento.autoria ? (
          <>
            <dt className="font-medium text-gray-900">Autoria</dt>
            <dd>{documento.autoria}</dd>
          </>
        ) : null}
        {documento.situacao ? (
          <>
            <dt className="font-medium text-gray-900">Situação</dt>
            <dd>{documento.situacao}</dd>
          </>
        ) : null}
      </dl>

      <section aria-labelledby="titulo-texto-integral" className="mt-6">
        <h2 id="titulo-texto-integral" className="text-xl font-semibold">
          Texto integral
        </h2>
        {link ? (
          <p className="mt-2">
            <a href={link.href} className="font-medium text-primaria-forte underline hover:no-underline">
              {link.site ? `Ler o texto integral de ${titulo}` : `Baixar o texto integral de ${titulo}`}
            </a>
            {complemento ? <span className="text-gray-700"> ({complemento})</span> : null}
          </p>
        ) : (
          <p className="mt-2 text-gray-800">O texto integral deste documento ainda não foi publicado no portal.</p>
        )}
      </section>
    </article>
  );
}
