import { Source_Sans_3, Source_Serif_4 } from 'next/font/google';

/*
  Fontes do painel, as mesmas da vitrine (Template Câmara): sem serifa no texto e nos dados,
  serifada nos títulos. O next/font baixa no build e serve do próprio domínio.
*/
export const fonteTexto = Source_Sans_3({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fonte-texto',
});

export const fonteTitulo = Source_Serif_4({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fonte-titulo',
  axes: ['opsz'],
});
