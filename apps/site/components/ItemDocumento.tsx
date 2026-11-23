import type { ResumoDeDocumento } from '@portal/db';
import Link from 'next/link';
import { complementoDoLink, linkDoArquivo } from '@/lib/arquivos';
import { dataCivil } from '@/lib/datas';
import { enderecoDoDocumento, tituloDoDocumento } from '@/lib/documentos';
import { Icone } from './Icone';

interface ItemDocumentoProps {
  documento: ResumoDeDocumento;
  /** Nível do título: 2 na lista de documentos, 3 numa seção da busca. */
  nivel?: 2 | 3;
}

/** Documento na lista: o cartão leva à página dele; o texto integral tem link próprio, por cima. */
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
    <article className="cartao cartao-interativo group flex flex-wrap gap-x-5 gap-y-3 p-5 sm:p-6">
      <span
        aria-hidden="true"
        className="a11y-hc-fundo flex size-11 shrink-0 items-center justify-center rounded-xl bg-primaria/10 text-primaria-forte"
      >
        <Icone nome="documento" />
      </span>
      <div className="min-w-0 grow basis-72">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <Titulo className="font-serif text-xl leading-snug font-semibold text-tinta">
            <Link href={enderecoDoDocumento(documento)} className="link-esticado decoration-2 underline-offset-4 group-hover:underline">
              {titulo}
            </Link>
          </Titulo>
          {documento.situacao ? (
            <p className="selo text-tinta-suave">
              <span className="sr-only">Situação: </span>
              {documento.situacao}
            </p>
          ) : null}
        </div>
        <p className="mt-1.5 text-tinta-suave">{documento.ementa}</p>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-tinta-fraca">
          <div>
            <dt className="inline font-semibold">Data: </dt>
            <dd className="inline tabular-nums">{dataCivil(documento.data)}</dd>
          </div>
          {documento.autoria ? (
            <div>
              <dt className="inline font-semibold">Autoria: </dt>
              <dd className="inline">{documento.autoria}</dd>
            </div>
          ) : null}
        </dl>
        {link ? (
          <p className="acima-do-link mt-4 inline-flex flex-wrap items-center gap-x-2 text-sm">
            <a href={link.href} className="link inline-flex items-center gap-1.5 font-semibold">
              <Icone nome={link.site ? 'externo' : 'download'} className="size-4" />
              Texto integral<span className="sr-only"> de {titulo}</span>
            </a>
            {complemento ? <span className="text-tinta-fraca">({complemento})</span> : null}
          </p>
        ) : null}
      </div>
    </article>
  );
}
