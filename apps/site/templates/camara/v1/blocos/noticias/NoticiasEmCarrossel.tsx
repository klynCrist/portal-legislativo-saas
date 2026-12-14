import type { ResumoDeNoticia } from '@portal/db';
import { CartaoDaNoticia, type DesenhoDoCartao } from './CartaoDaNoticia';

const CARTAO_VERTICAL: DesenhoDoCartao = {
  cartao: 'flex-col',
  imagem: 'w-full aspect-[16/10]',
  texto: 'px-3 pt-4 pb-2.5',
  titulo: 'text-lg leading-snug',
  resumo: 'line-clamp-2 text-sm leading-relaxed',
  larguras: '(min-width: 40rem) 20rem, 80vw',
};

/**
 * Carrossel horizontal: os cartões lado a lado numa trilha que rola (com encaixe) e vai
 * até a borda da tela. Não passa sozinho (WCAG 2.2.2). Os botões ficam no título da
 * seção (`BotoesDoCarrossel`, pelo `id` da lista).
 */
export function NoticiasEmCarrossel({ noticias, uf, idDaLista }: { noticias: ResumoDeNoticia[]; uf: string; idDaLista: string }) {
  return (
    <ul id={idDaLista} className="carrossel mt-6 gap-5 pb-5">
      {noticias.map((noticia) => (
        <li key={noticia.slug} className="w-[min(20rem,82%)] shrink-0">
          <CartaoDaNoticia noticia={noticia} uf={uf} desenho={CARTAO_VERTICAL} />
        </li>
      ))}
    </ul>
  );
}
