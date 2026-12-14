import type { ResumoDeNoticia } from '@portal/db';
import { FundoDaFaixa } from '../FundoDaFaixa';
import { CategoriaDaNoticia, DataDaNoticia, ImagemDaNoticia, LinkDaNoticia, temImagem, ZOOM_DA_IMAGEM } from './partes';

/** Classes de cada parte do cartão: a grade decide a forma (e muda com a largura do bloco). */
export interface DesenhoDoCartao {
  cartao: string;
  imagem: string;
  texto: string;
  titulo: string;
  /** Vazio: o resumo não aparece. */
  resumo: string;
  /** Largura da imagem na tela, para o navegador escolher a versão (`sizes`). */
  larguras: string;
}

/**
 * Cartão de notícia em ladrilho: a foto com cantos de 16 px dentro de um cartão de cantos
 * maiores, a categoria em etiqueta, o título em negrito e a data pequena. O cartão inteiro
 * é o link (pelo título), sobe 4 px sob o ponteiro e a foto aproxima devagar.
 */
export function CartaoDaNoticia({ noticia, uf, desenho }: { noticia: ResumoDeNoticia; uf: string; desenho: DesenhoDoCartao }) {
  const comImagem = temImagem(noticia);
  // Sem foto, o resumo ocupa o lugar dela (em vez de um vão entre o título e a data).
  const resumo = comImagem ? desenho.resumo : 'line-clamp-2 text-sm leading-relaxed @xl:line-clamp-4';
  return (
    <article className={`cartao cartao-interativo group flex h-full rounded-[1.5rem] p-2 ${desenho.cartao}`}>
      {comImagem ? (
        <div className={`shrink-0 overflow-hidden rounded-2xl bg-papel ${desenho.imagem}`}>
          <ImagemDaNoticia noticia={noticia} sizes={desenho.larguras} className={ZOOM_DA_IMAGEM} />
        </div>
      ) : null}
      <div className={`flex min-w-0 flex-1 flex-col ${comImagem ? desenho.texto : 'p-3 sm:p-4'}`}>
        <CategoriaDaNoticia noticia={noticia} className="mb-2.5" />
        <h3 className={`font-bold tracking-[-0.01em] text-tinta ${desenho.titulo}`}>
          <LinkDaNoticia noticia={noticia} />
        </h3>
        {resumo && noticia.resumo ? <p className={`mt-2 text-tinta-suave ${resumo}`}>{noticia.resumo}</p> : null}
        <DataDaNoticia noticia={noticia} uf={uf} className="mt-auto pt-3 text-xs font-medium tracking-[0.01em] text-tinta-fraca" />
      </div>
    </article>
  );
}

/**
 * A notícia principal: a foto ocupa o cartão todo e o texto branco fica embaixo, sobre o
 * véu escuro (contraste AA garantido). Sem foto, a cor da Câmara com os arcos do plenário.
 */
export function CartaoPrincipal({ noticia, uf, className, larguras }: { noticia: ResumoDeNoticia; uf: string; className: string; larguras: string }) {
  const comImagem = temImagem(noticia);
  return (
    <article
      className={`cartao-interativo group relative isolate flex h-full flex-col justify-end overflow-hidden rounded-[1.5rem] ${
        comImagem ? 'a11y-hc-fundo bg-tinta text-white' : 'text-primaria-texto'
      } ${className}`}
    >
      {comImagem ? (
        <div className="absolute inset-0 -z-10">
          <ImagemDaNoticia noticia={noticia} sizes={larguras} className={ZOOM_DA_IMAGEM} />
        </div>
      ) : (
        <FundoDaFaixa fundo="padrao" className="inset-0" />
      )}
      <div className={`px-6 pb-6 sm:px-8 sm:pb-8 ${comImagem ? 'veu-da-foto a11y-hc-fundo' : 'pt-10'}`}>
        <CategoriaDaNoticia noticia={noticia} className="mb-3" />
        <h3 className="max-w-[28ch] text-2xl leading-[1.15] font-bold tracking-[-0.02em] sm:text-3xl">
          <LinkDaNoticia noticia={noticia} />
        </h3>
        {/* Sem opacidade no texto: sobre a cor do órgão, ela tiraria o contraste garantido pelo tema. */}
        {noticia.resumo ? <p className="mt-3 line-clamp-3 max-w-[56ch] text-base leading-relaxed sm:text-lg">{noticia.resumo}</p> : null}
        <DataDaNoticia noticia={noticia} uf={uf} className="mt-4 text-sm font-medium" />
      </div>
    </article>
  );
}
