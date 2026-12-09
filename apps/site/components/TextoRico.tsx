import { ehLinkExterno, Icone } from '@portal/ui';
import { type BlocoDoTexto, lerTextoRico, type NoEmLinha } from '@portal/ui/texto-rico';
import Link from 'next/link';
import { createElement, type ReactNode } from 'react';

interface TextoRicoProps {
  /** O HTML gravado pelo editor do painel (ou o texto de antes dele, em parágrafos). */
  valor?: string | null;
  /** Os blocos já lidos (quem precisa saber antes se há texto lê uma vez só). */
  blocos?: BlocoDoTexto[];
  /**
   * Nível do subtítulo: 2 quando o título da página é o h1; 3 dentro de uma seção que já
   * tem um h2 (biografia, bloco Texto com título). O subtítulo menor fica um nível abaixo.
   */
  nivel?: 2 | 3;
  className?: string;
}

/**
 * Texto rico da vitrine: desenhado a partir da leitura com a lista do que é permitido
 * (`@portal/ui/texto-rico`), nunca com innerHTML. Link para fora do portal leva o ícone e
 * "(site externo)", como no resto da vitrine (eMAG). Sem texto, nada.
 */
export function TextoRico({ valor, blocos, nivel = 2, className = '' }: TextoRicoProps) {
  const lidos = blocos ?? lerTextoRico(valor);
  if (lidos.length === 0) return null;
  return createElement('div', { className: `texto-rico ${className}`.trim() }, ...lidos.map((bloco) => desenharBloco(bloco, nivel)));
}

function desenharBloco(bloco: BlocoDoTexto, nivel: 2 | 3): ReactNode {
  switch (bloco.tipo) {
    case 'paragrafo':
      return createElement('p', null, ...bloco.filhos.map(desenharNo));
    case 'subtitulo':
      return createElement(`h${nivel}`, null, ...bloco.filhos.map(desenharNo));
    case 'subtitulo-menor':
      return createElement(`h${nivel + 1}`, null, ...bloco.filhos.map(desenharNo));
    case 'citacao':
      return createElement('blockquote', null, ...bloco.blocos.map((dentro) => desenharBloco(dentro, nivel)));
    case 'lista':
    case 'lista-numerada':
      return createElement(
        bloco.tipo === 'lista' ? 'ul' : 'ol',
        null,
        ...bloco.itens.map((item) => createElement('li', null, ...item.map((dentro) => desenharBloco(dentro, nivel)))),
      );
  }
}

function desenharNo(no: NoEmLinha): ReactNode {
  switch (no.tipo) {
    case 'texto':
      return no.texto;
    case 'quebra':
      return createElement('br');
    case 'negrito':
      return createElement('strong', null, ...no.filhos.map(desenharNo));
    case 'italico':
      return createElement('em', null, ...no.filhos.map(desenharNo));
    case 'link':
      return desenharLink(no.href, no.filhos.map(desenharNo));
  }
}

function desenharLink(href: string, filhos: ReactNode[]): ReactNode {
  // Página do portal: navegação do Next, sem recarregar.
  if (href.startsWith('/')) return createElement(Link, { href, className: 'link' }, ...filhos);
  if (!ehLinkExterno(href)) return createElement('a', { href, className: 'link' }, ...filhos); // e-mail, telefone
  return createElement(
    'a',
    { href, className: 'link' },
    ...filhos,
    createElement(Icone, { nome: 'externo', className: 'ml-1 inline size-[0.85em] align-baseline' }),
    createElement('span', { className: 'sr-only' }, ' (site externo)'),
  );
}
