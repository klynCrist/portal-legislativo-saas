import type { ResumoDeNoticia } from '@portal/db';
import Link from 'next/link';
import { dataPorExtenso } from '@/lib/datas';
import { ImagemDoArquivo } from './ImagemDoArquivo';

type Variante = 'destaque' | 'linha' | 'compacta';

interface CartaoNoticiaProps {
  noticia: ResumoDeNoticia;
  uf: string;
  /** Nível do título: 2 na lista de notícias, 3 dentro de uma seção da página inicial. */
  nivel?: 2 | 3;
  /**
   * destaque: imagem grande e resumo (abre a página inicial); linha: imagem ao lado
   * do texto (lista de notícias); compacta: miniatura e título (coluna do início).
   */
  variante?: Variante;
}

/** Largura em que a imagem aparece em cada variante, para o navegador escolher a versão certa. */
const LARGURAS: Record<Variante, string> = {
  destaque: '(min-width: 72rem) 42rem, (min-width: 48rem) 60vw, 100vw',
  linha: '(min-width: 40rem) 14rem, 100vw',
  compacta: '6rem',
};

const ZOOM = 'size-full object-cover transition-transform duration-700 ease-mola motion-safe:group-hover:scale-[1.03]';

function Imagem({ noticia, variante, className }: { noticia: ResumoDeNoticia; variante: Variante; className: string }) {
  // Decorativa no cartão: o título ao lado já é o link e diz do que se trata.
  if (noticia.imagemArquivo) {
    return <ImagemDoArquivo imagem={noticia.imagemArquivo} alt="" sizes={LARGURAS[variante]} className={className} />;
  }
  if (noticia.imagemUrl) {
    // biome-ignore lint/performance/noImgElement: endereço externo, do conteúdo migrado de portais antigos.
    return <img src={noticia.imagemUrl} alt="" loading="lazy" decoding="async" className={className} />;
  }
  return null;
}

export function CartaoNoticia({ noticia, uf, nivel = 2, variante = 'linha' }: CartaoNoticiaProps) {
  const Titulo = nivel === 2 ? 'h2' : 'h3';
  const temImagem = Boolean(noticia.imagemArquivo || noticia.imagemUrl);
  const categoria = noticia.categoria ? <p className="rotulo text-primaria-forte">{noticia.categoria.nome}</p> : null;
  const data = noticia.publicadaEm ? (
    <time dateTime={noticia.publicadaEm.toISOString()}>{dataPorExtenso(noticia.publicadaEm, uf)}</time>
  ) : null;
  const titulo = (
    <Link href={`/noticias/${noticia.slug}`} className="link-esticado decoration-2 underline-offset-4 group-hover:underline">
      {noticia.titulo}
    </Link>
  );

  if (variante === 'destaque') {
    return (
      <article className="cartao cartao-interativo group flex h-full flex-col overflow-hidden">
        {temImagem ? (
          <div className="aspect-video overflow-hidden bg-papel">
            <Imagem noticia={noticia} variante={variante} className={ZOOM} />
          </div>
        ) : null}
        <div className="flex flex-1 flex-col p-6 sm:p-8">
          {categoria}
          <Titulo className="mt-2 font-serif text-2xl leading-tight font-semibold tracking-[-0.01em] text-tinta sm:text-3xl">{titulo}</Titulo>
          {noticia.resumo ? <p className="mt-3 text-lg text-tinta-suave">{noticia.resumo}</p> : null}
          {data ? <p className="mt-auto pt-6 text-sm text-tinta-fraca">{data}</p> : null}
        </div>
      </article>
    );
  }

  if (variante === 'compacta') {
    return (
      <article className="group relative flex items-start gap-4 py-5">
        {temImagem ? (
          <div className="aspect-square w-20 shrink-0 overflow-hidden rounded-xl bg-papel sm:w-24">
            <Imagem noticia={noticia} variante={variante} className={ZOOM} />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          {categoria}
          <Titulo className="mt-1 font-serif text-lg leading-snug font-semibold text-tinta">{titulo}</Titulo>
          {data ? <p className="mt-1.5 text-sm text-tinta-fraca">{data}</p> : null}
        </div>
      </article>
    );
  }

  return (
    // flex-wrap: com a fonte grande ou a tela estreita, a imagem fica em cima do texto.
    <article className="group relative flex flex-wrap items-start gap-x-7 gap-y-4 py-7">
      {temImagem ? (
        <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-papel sm:w-56 sm:shrink-0">
          <Imagem noticia={noticia} variante={variante} className={ZOOM} />
        </div>
      ) : null}
      <div className="min-w-0 max-w-3xl grow basis-72">
        {categoria}
        <Titulo className="mt-1.5 font-serif text-xl leading-snug font-semibold text-tinta sm:text-2xl">{titulo}</Titulo>
        {noticia.resumo ? <p className="mt-2 text-tinta-suave">{noticia.resumo}</p> : null}
        {data ? <p className="mt-3 text-sm text-tinta-fraca">{data}</p> : null}
      </div>
    </article>
  );
}
