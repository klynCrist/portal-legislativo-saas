import type { ReactNode } from 'react';

/** Ícone de traço (contorno) ou preenchido (marcas das redes sociais). */
type Desenho = { traco: ReactNode } | { preenchido: ReactNode };

/*
  Ícones do produto (vitrine e painel), numa grade de 24 e traço de 1,75: mesma linguagem
  em todo o portal. O preenchimento fica no <g>, não no <svg>: o alto contraste
  pinta o <svg> de amarelo com `fill`, e um ícone de traço viraria um borrão.
*/
const ICONES = {
  busca: {
    traco: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
  },
  menu: { traco: <path d="M4 7h16M4 12h16M4 17h16" /> },
  fechar: { traco: <path d="M6 6l12 12M18 6 6 18" /> },
  'seta-direita': { traco: <path d="M5 12h14M13 6l6 6-6 6" /> },
  'seta-esquerda': { traco: <path d="M19 12H5M11 6l-6 6 6 6" /> },
  'chevron-direita': { traco: <path d="m9.5 6 6 6-6 6" /> },
  'chevron-esquerda': { traco: <path d="m14.5 6-6 6 6 6" /> },
  'chevron-baixo': { traco: <path d="m6 9.5 6 6 6-6" /> },
  calendario: {
    traco: (
      <>
        <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
        <path d="M3.5 9.75h17M8 3v4M16 3v4" />
      </>
    ),
  },
  relogio: {
    traco: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
  },
  local: {
    traco: (
      <>
        <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
  },
  telefone: {
    traco: <path d="M5.5 4h3l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3.5 6a2 2 0 0 1 2-2z" />,
  },
  email: {
    traco: (
      <>
        <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
        <path d="m3.75 7.25 8.25 6 8.25-6" />
      </>
    ),
  },
  documento: {
    traco: (
      <>
        <path d="M13.5 3H7a2.5 2.5 0 0 0-2.5 2.5v13A2.5 2.5 0 0 0 7 21h10a2.5 2.5 0 0 0 2.5-2.5V9z" />
        <path d="M13.5 3v6h6M8.5 13.5h7M8.5 17h4.5" />
      </>
    ),
  },
  download: { traco: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /> },
  externo: {
    traco: <path d="M14 4h6v6M20 4l-8.5 8.5M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />,
  },
  grafico: { traco: <path d="M4 20h16M7 16.5V11M12 16.5V6M17 16.5V8.5" /> },
  balao: {
    traco: (
      <>
        <path d="M6 4.5h12a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5h-6.5L7 21v-3.5H6A2.5 2.5 0 0 1 3.5 15V7A2.5 2.5 0 0 1 6 4.5z" />
        <path d="M8 9.5h8M8 13h5" />
      </>
    ),
  },
  pessoas: {
    traco: (
      <>
        <circle cx="9" cy="8.5" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0M15.5 5.2a3.5 3.5 0 0 1 0 6.6M18 14.3a6.5 6.5 0 0 1 3.5 5.7" />
      </>
    ),
  },
  grupo: {
    traco: (
      <>
        <circle cx="12" cy="7.5" r="3" />
        <circle cx="5" cy="10" r="2.25" />
        <circle cx="19" cy="10" r="2.25" />
        <path d="M7 20a5 5 0 0 1 10 0M1.5 19.5a3.75 3.75 0 0 1 5.25-3.4M22.5 19.5a3.75 3.75 0 0 0-5.25-3.4" />
      </>
    ),
  },
  camara: {
    traco: <path d="M3.5 9 12 4l8.5 5M5 9.5h14M6.5 10.5v6.5M10.5 10.5v6.5M13.5 10.5v6.5M17.5 10.5v6.5M5 17.5h14M3.5 20.5h17" />,
  },
  noticia: {
    traco: (
      <>
        <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
        <path d="M7 8.5h10M7 12h4.5M7 15.5h4.5M14 12h3v3.5h-3z" />
      </>
    ),
  },
  contraste: {
    traco: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none" />
      </>
    ),
  },
  acessibilidade: {
    traco: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="7.5" r="1.4" fill="currentColor" stroke="none" />
        <path d="M7.5 10.25 12 11.25l4.5-1M12 11.25v3.25M12 14.5l-2.5 4M12 14.5l2.5 4" />
      </>
    ),
  },
  check: { traco: <path d="m5 12.5 4.5 4.5L19 7.5" /> },
  copiar: {
    traco: (
      <>
        <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.25" />
        <path d="M15.5 8.5V6.25a2.25 2.25 0 0 0-2.25-2.25h-7A2.25 2.25 0 0 0 4 6.25v7a2.25 2.25 0 0 0 2.25 2.25H8.5" />
      </>
    ),
  },
  transmissao: {
    traco: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M10.25 8.75v6.5L15.5 12z" fill="currentColor" />
      </>
    ),
  },
  alerta: {
    traco: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.75v5M12 16.25v.01" />
      </>
    ),
  },
  inicio: { traco: <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15V14H9v6.5H5.5A1.5 1.5 0 0 1 4 19z" /> },
  escudo: { traco: <path d="M12 3.5 5 6v5.5c0 4.5 3 7.7 7 9 4-1.3 7-4.5 7-9V6z" /> },
  mapa: { traco: <path d="M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2zM9 4.5v13M15 6.5v13" /> },
  mais: { traco: <path d="M12 5v14M5 12h14" /> },
  // Página com cabeçalho e coluna (páginas do portal).
  paginas: {
    traco: (
      <>
        <rect x="3.5" y="4" width="17" height="16" rx="2.5" />
        <path d="M3.5 9h17M9.5 9v11" />
      </>
    ),
  },
  // Itens ligados a um grupo (menu do portal, mapa do site).
  arvore: {
    traco: (
      <>
        <rect x="9" y="3.5" width="6" height="4.5" rx="1.25" />
        <rect x="3.5" y="16" width="6" height="4.5" rx="1.25" />
        <rect x="14.5" y="16" width="6" height="4.5" rx="1.25" />
        <path d="M12 8v4M6.5 16v-2a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v2" />
      </>
    ),
  },
  informacao: {
    traco: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 11v5.25M12 7.75v.01" />
      </>
    ),
  },
  sair: { traco: <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 16l-4-4 4-4M6 12h10" /> },
  globo: {
    traco: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5S9.6 5.8 12 3.5z" />
      </>
    ),
  },
  usuario: {
    traco: (
      <>
        <circle cx="12" cy="8.5" r="3.75" />
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
      </>
    ),
  },
  instagram: {
    traco: (
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.25" cy="6.75" r="1.1" fill="currentColor" stroke="none" />
      </>
    ),
  },
  facebook: {
    preenchido: (
      <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21z" />
    ),
  },
  youtube: {
    preenchido: (
      <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.5 2.5 0 0 0-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3z" />
    ),
  },
  x: {
    preenchido: (
      <path d="M17.8 3.5h3l-6.6 7.5 7.8 9.5h-6.1l-4.8-6.2-5.5 6.2h-3l7.1-8L2 3.5h6.2l4.3 5.7zm-1 15.3h1.7L7.3 5.1H5.5z" />
    ),
  },
} satisfies Record<string, Desenho>;

export type NomeDoIcone = keyof typeof ICONES;

/** Sem `size-`, `w-` ou `h-` na classe, o SVG ocuparia toda a largura do pai. */
const TEM_TAMANHO = /(^|\s)(size|w|h)-/;

/**
 * Ícone decorativo: o texto ao lado diz o que é (fica fora do leitor de tela). Tamanho em rem, como a fonte:
 * `size-5` quando a classe não traz tamanho (ex.: só a cor ou a margem).
 */
export function Icone({ nome, className = '' }: { nome: NomeDoIcone; className?: string }) {
  const desenho: Desenho = ICONES[nome];
  const tamanho = TEM_TAMANHO.test(className) ? '' : 'size-5 ';
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className={`shrink-0 ${tamanho}${className}`.trim()}>
      {'traco' in desenho ? (
        <g fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
          {desenho.traco}
        </g>
      ) : (
        <g fill="currentColor" fillRule="evenodd">
          {desenho.preenchido}
        </g>
      )}
    </svg>
  );
}
