import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Icone } from './Icone';

function classeDoIcone(className?: string): string | undefined {
  return renderToStaticMarkup(createElement(Icone, { nome: 'check', className })).match(/class="([^"]*)"/)?.[1];
}

describe('Icone', () => {
  it('fica em size-5 quando a classe não traz tamanho (senão ocupa a largura do pai)', () => {
    expect(classeDoIcone()).toBe('shrink-0 size-5');
    expect(classeDoIcone('mt-0.5 text-primaria-forte')).toBe('shrink-0 size-5 mt-0.5 text-primaria-forte');
    expect(classeDoIcone('sm:size-6')).toBe('shrink-0 size-5 sm:size-6');
  });

  it('respeita o tamanho pedido', () => {
    expect(classeDoIcone('size-4')).toBe('shrink-0 size-4');
    expect(classeDoIcone('mt-1 h-6 w-auto')).toBe('shrink-0 mt-1 h-6 w-auto');
  });
});
