import { Source_Sans_3, Source_Serif_4 } from 'next/font/google';

/*
  Fontes do Template Câmara v1: serifada nos títulos (tom institucional, de
  diário oficial) e sem serifa de leitura fácil no texto e nos controles. O
  next/font baixa os arquivos no build e o portal os serve do próprio domínio: o
  navegador do cidadão não faz nenhum pedido ao Google (LGPD).
*/
export const fonteTexto = Source_Sans_3({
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
