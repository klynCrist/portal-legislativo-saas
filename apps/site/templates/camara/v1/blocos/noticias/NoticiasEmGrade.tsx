import type { ResumoDeNoticia } from '@portal/db';
import { CartaoDaNoticia, CartaoPrincipal, type DesenhoDoCartao } from './CartaoDaNoticia';

/** Lugar de cada notícia (menos a principal) na grade larga, de 4 colunas. */
type Forma = 'alta' | 'larga' | 'pequena';

/**
 * A grade larga pela quantidade: a principal sempre em 2×2 (sozinha, a linha toda), e as
 * outras encaixadas sem buraco. "larga" é 2×1 (foto ao lado do texto), "alta" é 2×2.
 *   2: principal | alta        3: principal | larga / larga
 *   4: principal | larga / pequena pequena
 *   5: principal | pequena pequena / pequena pequena
 *   6: principal | larga / pequena pequena, e embaixo larga | larga
 */
const FORMAS: Record<number, Forma[]> = {
  1: [],
  2: ['alta'],
  3: ['larga', 'larga'],
  4: ['larga', 'pequena', 'pequena'],
  5: ['pequena', 'pequena', 'pequena', 'pequena'],
  6: ['larga', 'pequena', 'pequena', 'larga', 'larga'],
};

/*
  O desenho muda com a largura do bloco (container queries em rem, que acompanham a fonte
  da barra de acessibilidade, ao contrário dos breakpoints da tela):
  - estreito (até 36rem): uma coluna; as outras notícias em linha, com miniatura;
  - médio (@xl, de 36rem): duas colunas, a principal em cima; a última, se sobrar sozinha, deitada;
  - largo (@4xl, de 56rem): a grade mista de 4 colunas, com as formas acima.
*/
const CARTAO = {
  base: 'flex-row items-center gap-4',
  medio: { vertical: '@xl:flex-col @xl:items-stretch @xl:gap-0', deitado: '@xl:flex-row @xl:items-stretch @xl:gap-5' },
  largo: { vertical: '@4xl:flex-col @4xl:items-stretch @4xl:gap-0', deitado: '@4xl:flex-row @4xl:items-stretch @4xl:gap-5' },
};

const IMAGEM = {
  base: 'w-24 aspect-square self-center',
  medio: {
    vertical: '@xl:w-full @xl:aspect-[16/10] @xl:self-auto @xl:min-h-0',
    deitado: '@xl:w-[42%] @xl:aspect-auto @xl:self-stretch @xl:min-h-40',
  },
  largo: {
    vertical: '@4xl:w-full @4xl:aspect-[16/10] @4xl:self-auto @4xl:min-h-0',
    deitado: '@4xl:w-[42%] @4xl:aspect-auto @4xl:self-stretch @4xl:min-h-40',
  },
};

const TEXTO = {
  base: 'py-1 pr-2',
  medio: { vertical: '@xl:px-3 @xl:pt-4 @xl:pb-2.5', deitado: '@xl:py-3 @xl:pr-4 @xl:pl-0' },
  largo: { vertical: '@4xl:px-3 @4xl:pt-4 @4xl:pb-2.5', deitado: '@4xl:py-4 @4xl:pr-4 @4xl:pl-0' },
};

const LUGAR_NO_LARGO: Record<Forma, string> = {
  alta: '@4xl:col-span-2 @4xl:row-span-2',
  larga: '@4xl:col-span-2',
  pequena: '@4xl:col-span-1',
};

type Orientacao = 'vertical' | 'deitado';

function desenhoDoCartao(forma: Forma, sobraSozinhaNoMedio: boolean): { lugar: string; desenho: DesenhoDoCartao } {
  const medio: Orientacao = sobraSozinhaNoMedio ? 'deitado' : 'vertical';
  const largo: Orientacao = forma === 'larga' ? 'deitado' : 'vertical';
  const destaque = forma !== 'pequena';
  return {
    lugar: `${sobraSozinhaNoMedio ? '@xl:col-span-2' : ''} ${LUGAR_NO_LARGO[forma]}`,
    desenho: {
      cartao: `${CARTAO.base} ${CARTAO.medio[medio]} ${CARTAO.largo[largo]}`,
      imagem: `${IMAGEM.base} ${IMAGEM.medio[medio]} ${IMAGEM.largo[largo]}`,
      texto: `${TEXTO.base} ${TEXTO.medio[medio]} ${TEXTO.largo[largo]}`,
      titulo: `text-[1.0625rem] leading-snug @xl:text-lg ${destaque ? '@4xl:text-xl' : ''}`,
      // O resumo só cabe nos cartões grandes da grade larga.
      resumo: destaque ? 'hidden text-sm leading-relaxed @4xl:line-clamp-3' : '',
      larguras: forma === 'pequena' ? '(min-width: 72rem) 17rem, (min-width: 40rem) 45vw, 6rem' : '(min-width: 72rem) 24rem, (min-width: 40rem) 45vw, 6rem',
    },
  };
}

/** Grade mista (bento): a notícia mais recente grande, as outras em volta, sem buraco para 1 a 6 notícias. */
export function NoticiasEmGrade({ noticias, uf }: { noticias: ResumoDeNoticia[]; uf: string }) {
  const [principal, ...outras] = noticias;
  if (!principal) return null;
  const formas = FORMAS[noticias.length] ?? FORMAS[5] ?? [];
  // No médio (2 colunas), a última das outras fica sozinha na linha quando elas são em número ímpar.
  const sobraNoMedio = outras.length % 2 === 1;

  return (
    <div className="@container mt-7">
      {/*
        As duas linhas da principal têm a mesma altura; a terceira (com 6 notícias) fica do
        tamanho do conteúdo. Sozinha, a principal ocupa uma linha só: sem as duas linhas fixas,
        que deixariam a segunda vazia.
      */}
      <ul
        className={`grid grid-cols-1 gap-4 @xl:grid-cols-2 @xl:gap-5 @4xl:grid-cols-4 ${
          outras.length > 0 ? '@4xl:grid-rows-[repeat(2,minmax(0,1fr))]' : ''
        }`}
      >
        <li className={`@xl:col-span-2 ${outras.length === 0 ? '@4xl:col-span-4' : '@4xl:row-span-2'}`}>
          <CartaoPrincipal
            noticia={principal}
            uf={uf}
            className={`min-h-[22rem] @xl:min-h-[24rem] ${outras.length === 0 ? '@4xl:min-h-[26rem]' : '@4xl:min-h-[30rem]'}`}
            larguras="(min-width: 72rem) 36rem, 100vw"
          />
        </li>
        {outras.map((noticia, indice) => {
          const { lugar, desenho } = desenhoDoCartao(formas[indice] ?? 'pequena', sobraNoMedio && indice === outras.length - 1);
          return (
            <li key={noticia.slug} className={lugar}>
              <CartaoDaNoticia noticia={noticia} uf={uf} desenho={desenho} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
