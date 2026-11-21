import type { ResumoDeDocumento } from '@portal/db';
import Link from 'next/link';
import { complementoDoLink, linkDoArquivo } from '@/lib/arquivos';
import { dataCivil } from '@/lib/datas';
import { enderecoDoDocumento, tituloDoDocumento } from '@/lib/documentos';

interface ItemDocumentoProps {
  documento: ResumoDeDocumento;
  /** Nível do título: 2 na lista de documentos, 3 numa seção da busca. */
  nivel?: 2 | 3;
}

export function ItemDocumento({ documento, nivel = 2 }: ItemDocumentoProps) {
  const Titulo = nivel === 2 ? 'h2' : 'h3';
  const titulo = tituloDoDocumento(documento);
  const link = linkDoArquivo(documento.arquivo, {
    url: documento.arquivoUrl,
    formato: documento.arquivoFormato,
    bytes: documento.arquivoBytes,
  });
  const complemento = link ? complementoDoLink(link) : null;

  return (
    <article className="rounded-lg border border-gray-300 p-5">
      <Titulo className="text-lg font-semibold">
        <Link href={enderecoDoDocumento(documento)} className="text-primaria-forte underline hover:no-underline focus:outline-2 focus:outline-offset-2">
          {titulo}
        </Link>
      </Titulo>
      <p className="mt-1 text-gray-800">{documento.ementa}</p>
      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-700">
        <div>
          <dt className="inline font-medium">Data: </dt>
          <dd className="inline">{dataCivil(documento.data)}</dd>
        </div>
        {documento.autoria ? (
          <div>
            <dt className="inline font-medium">Autoria: </dt>
            <dd className="inline">{documento.autoria}</dd>
          </div>
        ) : null}
        {documento.situacao ? (
          <div>
            <dt className="inline font-medium">Situação: </dt>
            <dd className="inline">{documento.situacao}</dd>
          </div>
        ) : null}
      </dl>
      {link ? (
        <p className="mt-2 text-sm">
          <a href={link.href} className="font-medium text-primaria-forte underline hover:no-underline">
            Texto integral<span className="sr-only"> de {titulo}</span>
          </a>
          {complemento ? <span className="text-gray-700"> ({complemento})</span> : null}
        </p>
      ) : null}
    </article>
  );
}
