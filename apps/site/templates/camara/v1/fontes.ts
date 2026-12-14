import { Public_Sans, Source_Serif_4 } from 'next/font/google';

/*
  Fontes do Template Câmara v1: serifada só nos títulos principais (h1 e h2: tom
  institucional, de diário oficial) e uma sem serifa de desenho público, larga e de
  leitura fácil, no texto, nos títulos dos cartões, nos números e nos controles. O
  next/font baixa os arquivos no build e o portal os serve do próprio domínio: o
  navegador do cidadão não faz nenhum pedido ao Google (LGPD).
*/
export const fonteTexto = Public_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fonte-texto',
});

/** Com o eixo de tamanho óptico: o desenho afina nos títulos grandes e encorpa nos pequenos. */
export const fonteTitulo = Source_Serif_4({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fonte-titulo',
  axes: ['opsz'],
});
