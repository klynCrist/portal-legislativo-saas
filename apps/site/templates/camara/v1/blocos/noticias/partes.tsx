import type { ResumoDeNoticia } from '@portal/db';
import Link from 'next/link';
import { ImagemDoArquivo } from '@/components/ImagemDoArquivo';
import { dataPorExtenso } from '@/lib/datas';

/** Zoom lento da imagem quando o cartão está sob o ponteiro (nada com o movimento reduzido). */
export const ZOOM_DA_IMAGEM = 'size-full object-cover transition-transform duration-700 ease-mola motion-safe:group-hover:scale-[1.04]';

export function temImagem(noticia: ResumoDeNoticia): boolean {
  return Boolean(noticia.imagemArquivo || noticia.imagemUrl);
}

/** A foto da notícia. Decorativa no cartão: o título ao lado já é o link e diz do que se trata. */
export function ImagemDaNoticia({ noticia, sizes, className }: { noticia: ResumoDeNoticia; sizes: string; className: string }) {
  if (noticia.imagemArquivo) return <ImagemDoArquivo imagem={noticia.imagemArquivo} alt="" sizes={sizes} className={className} />;
  if (noticia.imagemUrl) {
    // biome-ignore lint/performance/noImgElement: endereço externo, do conteúdo migrado de portais antigos.
    return <img src={noticia.imagemUrl} alt="" loading="lazy" decoding="async" className={className} />;
  }
  return null;
}

/** A categoria em etiqueta, na cor de destaque do órgão. */
export function CategoriaDaNoticia({ noticia, className = '' }: { noticia: ResumoDeNoticia; className?: string }) {
  if (!noticia.categoria) return null;
  return (
    <p className={className}>
      <span className="etiqueta">{noticia.categoria.nome}</span>
    </p>
  );
}

export function DataDaNoticia({ noticia, uf, className }: { noticia: ResumoDeNoticia; uf: string; className: string }) {
  if (!noticia.publicadaEm) return null;
  return (
    <p className={className}>
      <time dateTime={noticia.publicadaEm.toISOString()}>{dataPorExtenso(noticia.publicadaEm, uf)}</time>
    </p>
  );
}

/** O título é o link e cobre o cartão inteiro (`link-esticado`): um alvo só, grande, para o toque. */
export function LinkDaNoticia({ noticia }: { noticia: ResumoDeNoticia }) {
  return (
    <Link href={`/noticias/${noticia.slug}`} className="link-esticado decoration-2 underline-offset-4 group-hover:underline">
      {noticia.titulo}
    </Link>
  );
}
