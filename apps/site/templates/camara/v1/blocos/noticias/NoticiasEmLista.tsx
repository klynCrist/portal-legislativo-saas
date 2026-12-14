import type { ResumoDeNoticia } from '@portal/db';
import { Icone } from '@/components/Icone';
import { CategoriaDaNoticia, DataDaNoticia, ImagemDaNoticia, LinkDaNoticia, temImagem, ZOOM_DA_IMAGEM } from './partes';

/**
 * Lista vertical: uma notícia por linha, foto de cantos arredondados ao lado do texto. No
 * bloco estreito (celular, fonte grande), miniatura e só o título; a partir de 36rem, a
 * foto maior e o resumo. A seta anda quando a linha está sob o ponteiro.
 */
export function NoticiasEmLista({ noticias, uf }: { noticias: ResumoDeNoticia[]; uf: string }) {
  return (
    <div className="@container mt-6">
      <ul className="divide-y divide-linha border-y border-linha">
        {noticias.map((noticia) => (
          <li key={noticia.slug}>
            <article className="group relative flex items-center gap-4 py-5 @xl:gap-7 @xl:py-6">
              {temImagem(noticia) ? (
                <div className="aspect-square w-24 shrink-0 overflow-hidden rounded-2xl bg-papel @xl:aspect-[16/10] @xl:w-60">
                  <ImagemDaNoticia noticia={noticia} sizes="(min-width: 40rem) 15rem, 6rem" className={ZOOM_DA_IMAGEM} />
                </div>
              ) : null}
              <div className="min-w-0 flex-1">
                <CategoriaDaNoticia noticia={noticia} className="mb-2.5" />
                <h3 className="text-lg leading-snug font-bold tracking-[-0.01em] text-tinta @xl:text-2xl">
                  <LinkDaNoticia noticia={noticia} />
                </h3>
                {noticia.resumo ? <p className="mt-2 hidden max-w-[62ch] text-tinta-suave @xl:line-clamp-2">{noticia.resumo}</p> : null}
                <DataDaNoticia noticia={noticia} uf={uf} className="mt-2.5 text-xs font-medium tracking-[0.01em] text-tinta-fraca" />
              </div>
              <span
                aria-hidden="true"
                className="a11y-hc-fundo hidden size-11 shrink-0 items-center justify-center rounded-full bg-papel text-primaria-forte ring-1 ring-linha transition-[transform,background-color] duration-300 ease-mola group-hover:translate-x-1 group-hover:bg-primaria/10 @xl:flex"
              >
                <Icone nome="seta-direita" className="size-5" />
              </span>
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
