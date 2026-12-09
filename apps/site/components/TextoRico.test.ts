import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TextoRico } from './TextoRico';

const desenhar = (valor: string, nivel?: 2 | 3) => renderToStaticMarkup(createElement(TextoRico, { valor, nivel }));

describe('texto rico na vitrine', () => {
  it('desenha os blocos permitidos e nada mais', () => {
    const html = desenhar(
      '<h2>Votação</h2><p>Texto <strong>forte</strong> e <em>itálico</em>.<br>Linha.</p><ul><li><p>um</p></li></ul><ol><li><p>dois</p></li></ol>' +
        '<blockquote><p>Citação</p></blockquote><p><img src=x onerror="alert(1)"><script>alert(2)</script></p>',
    );
    expect(html).toBe(
      '<div class="texto-rico"><h2>Votação</h2><p>Texto <strong>forte</strong> e <em>itálico</em>.<br/>Linha.</p>' +
        '<ul><li><p>um</p></li></ul><ol><li><p>dois</p></li></ol><blockquote><p>Citação</p></blockquote></div>',
    );
  });

  it('dentro de uma seção, os subtítulos descem um nível', () => {
    expect(desenhar('<h2>A</h2><h3>B</h3>', 3)).toBe('<div class="texto-rico"><h3>A</h3><h4>B</h4></div>');
  });

  it('link para fora leva o ícone e "(site externo)"; página do portal e e-mail, não', () => {
    const html = desenhar('<p><a href="https://www.gov.br/">gov</a> <a href="/sobre">sobre</a> <a href="mailto:a@b.test">e-mail</a></p>');
    expect(html).toContain('<a href="https://www.gov.br/" class="link">gov<svg');
    expect(html).toContain('<span class="sr-only"> (site externo)</span></a>');
    expect(html).toContain('<a class="link" href="/sobre">sobre</a>');
    expect(html).toContain('<a href="mailto:a@b.test" class="link">e-mail</a>');
    expect(html.match(/site externo/g)).toHaveLength(1);
  });

  it('o texto de antes do editor aparece em parágrafos, e vazio não desenha nada', () => {
    expect(desenhar('Um.\n\nDois.')).toBe('<div class="texto-rico"><p>Um.</p><p>Dois.</p></div>');
    expect(desenhar('<p></p>')).toBe('');
  });
});
