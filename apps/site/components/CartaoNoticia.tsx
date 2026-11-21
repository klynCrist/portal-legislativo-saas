import type { ResumoDeNoticia } from '@portal/db';
import Link from 'next/link';
import { dataPorExtenso } from '@/lib/datas';
import { ImagemDoArquivo } from './ImagemDoArquivo';

interface CartaoNoticiaProps {
  noticia: ResumoDeNoticia;
  uf: string;
  /** Nível do título: 2 na lista de notícias, 3 dentro de uma seção da página inicial. */
  nivel?: 2 | 3;
}

export function CartaoNoticia({ noticia, uf, nivel = 2 }: CartaoNoticiaProps) {
  const Titulo = nivel === 2 ? 'h2' : 'h3';
  return (
    <article className="flex h-full flex-col rounded-lg border border-gray-300 p-5">
      {noticia.imagemArquivo ? (
        // Decorativa no cartão: o título ao lado já é o link e diz do que se trata.
        <ImagemDoArquivo
          imagem={noticia.imagemArquivo}
          alt=""
          sizes="(min-width: 64rem) 22rem, (min-width: 40rem) 50vw, 100vw"
          className="mb-4 aspect-video w-full rounded object-cover"
        />
      ) : noticia.imagemUrl ? (
        // biome-ignore lint/performance/noImgElement: endereço externo, do conteúdo migrado de portais antigos.
        <img src={noticia.imagemUrl} alt="" className="mb-4 aspect-video w-full rounded object-cover" />
      ) : null}
      {noticia.categoria ? <p className="text-sm font-medium text-primaria-forte">{noticia.categoria.nome}</p> : null}
      <Titulo className="mt-1 text-lg font-semibold text-gray-900">
        <Link href={`/noticias/${noticia.slug}`} className="hover:underline focus:outline-2 focus:outline-offset-2">
          {noticia.titulo}
        </Link>
      </Titulo>
      {noticia.publicadaEm ? (
        <p className="mt-1 text-sm text-gray-700">
          <time dateTime={noticia.publicadaEm.toISOString()}>{dataPorExtenso(noticia.publicadaEm, uf)}</time>
        </p>
      ) : null}
      {noticia.resumo ? <p className="mt-2 text-gray-800">{noticia.resumo}</p> : null}
    </article>
  );
}
