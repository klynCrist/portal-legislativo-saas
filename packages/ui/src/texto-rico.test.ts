import { describe, expect, it } from 'vitest';
import { ehLinkExterno, enderecoDigitado, enderecoDoLink } from './links';
import { lerTextoRico, limparTextoRico, primeiroParagrafo, textoSimples } from './texto-rico';

describe('enderecoDoLink', () => {
  it('aceita página do portal, site, e-mail e telefone', () => {
    expect(enderecoDoLink('/noticias/sessao')).toBe('/noticias/sessao');
    expect(enderecoDoLink('https://www.camara.leg.br/lei')).toBe('https://www.camara.leg.br/lei');
    expect(enderecoDoLink('http://transparencia.mt.gov.br')).toBe('http://transparencia.mt.gov.br/');
    expect(enderecoDoLink('mailto:ouvidoria@camara.test')).toBe('mailto:ouvidoria@camara.test');
    expect(enderecoDoLink('tel:+55 (65) 3333-4444')).toBe('tel:+556533334444');
  });

  it('recusa javascript:, data:, outro site disfarçado de caminho e usuário na URL', () => {
    for (const ruim of [
      'javascript:alert(1)',
      ' JavaScript:alert(1)',
      'java\tscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      '//golpe.test/caminho',
      '/\\golpe.test',
      'https://usuario:senha@golpe.test',
      'https://localhost',
      'mailto:sem-arroba',
      'tel:abc',
      '',
      'noticias',
    ]) {
      expect(enderecoDoLink(ruim), ruim).toBeNull();
    }
  });

  it('completa o que a pessoa digita e reconhece link para fora', () => {
    expect(enderecoDigitado('www.camara.leg.br')).toBe('https://www.camara.leg.br/');
    expect(enderecoDigitado('ouvidoria@camara.test')).toBe('mailto:ouvidoria@camara.test');
    expect(enderecoDigitado('javascript:alert(1)')).toBeNull();
    expect(ehLinkExterno('https://www.gov.br')).toBe(true);
    expect(ehLinkExterno('/sobre')).toBe(false);
    expect(ehLinkExterno('mailto:a@b.test')).toBe(false);
  });
});

describe('limparTextoRico', () => {
  it('mantém o que o editor produz, igual', () => {
    const doEditor =
      '<h2>Votação</h2><p>A sessão <strong>aprovou</strong> o <em>orçamento</em>.<br>Veja <a href="/documentos">os documentos</a>.</p>' +
      '<h3>Próximos passos</h3><ul><li><p>Sanção</p></li><li><p>Publicação</p><ol><li><p>No diário</p></li></ol></li></ul>' +
      '<blockquote><p>“Foi um dia histórico.”</p></blockquote><p>Fonte: <a href="https://www.gov.br/">gov.br</a></p>';
    expect(limparTextoRico(doEditor)).toBe(doEditor);
  });

  it('tira script, estilo, eventos, imagens e links perigosos', () => {
    const sujo =
      '<p onclick="roubar()" style="color:red">Oi <script>alert(1)</script><img src=x onerror="alert(2)">' +
      '<a href="javascript:alert(3)">clique</a> <a href="https://site.test" target="_blank" onmouseover="x()">site</a></p>' +
      '<style>p{display:none}</style><iframe src="https://golpe.test"></iframe><svg><script>alert(4)</script></svg>';
    expect(limparTextoRico(sujo)).toBe('<p>Oi clique <a href="https://site.test/">site</a></p>');
  });

  it('escapa o texto e os endereços', () => {
    expect(limparTextoRico('<p>5 &lt; 6 &amp; 7 &gt; 3 "aspas"</p>')).toBe('<p>5 &lt; 6 &amp; 7 &gt; 3 "aspas"</p>');
    expect(limparTextoRico('<p><a href="/busca?q=a&amp;b=c">busca</a></p>')).toBe('<p><a href="/busca?q=a&amp;b=c">busca</a></p>');
    // Aspas: no site, o endereço vai codificado; num caminho do portal, o link cai e fica o texto.
    expect(limparTextoRico('<p><a href="https://site.test/?q=&quot;x&quot;">site</a></p>')).toBe(
      '<p><a href="https://site.test/?q=%22x%22">site</a></p>',
    );
    expect(limparTextoRico('<p><a href="/x&quot; onclick=&quot;y">caminho</a></p>')).toBe('<p>caminho</p>');
    // Um "<" solto vira texto, não marcação.
    expect(limparTextoRico('<p><scr<script>ipt>alert(1)</p>')).not.toContain('<script');
  });

  it('arruma o HTML colado do Word e de outros sites', () => {
    const colado =
      '<div class="WordSection1"><p class="MsoNormal"><span style="font-family:Calibri"><b>Atenção</b>: sessão às <i>9h</i></span><o:p></o:p></p>' +
      '<h1>Título grande</h1><h4>Título pequeno</h4><p>&nbsp;</p>' +
      '<table><tr><td>Célula 1</td><td>Célula 2</td></tr></table>' +
      '<ul><li>Item sem parágrafo</li><li><font color="red">Item colorido</font></li></ul></div>';
    expect(limparTextoRico(colado)).toBe(
      '<p><strong>Atenção</strong>: sessão às <em>9h</em></p><h2>Título grande</h2><h3>Título pequeno</h3>' +
        '<p>Célula 1</p><p>Célula 2</p><ul><li><p>Item sem parágrafo</p></li><li><p>Item colorido</p></li></ul>',
    );
  });

  it('junta espaços e tira vazios, como o navegador mostra', () => {
    expect(limparTextoRico('<p>  muitos   espaços\n\ne linhas  </p><p></p><p> <br> </p><h2> </h2><ul><li></li></ul>')).toBe(
      '<p>muitos espaços e linhas</p>',
    );
    expect(limparTextoRico('<p>a <strong> b</strong> <em> </em>c<br><br></p>')).toBe('<p>a <strong>b</strong> c</p>');
    expect(limparTextoRico('<p></p>')).toBe('');
    expect(limparTextoRico('')).toBe('');
    expect(limparTextoRico(null)).toBe('');
  });

  it('não deixa link dentro de link nem parágrafo dentro de linha', () => {
    expect(limparTextoRico('<p><a href="/a">um <a href="/b">dois</a></a></p>')).toBe('<p><a href="/a">um </a><a href="/b">dois</a></p>');
    expect(limparTextoRico('<p><strong>início<div>bloco</div>fim</strong></p>')).toBe('<p><strong>início bloco fim</strong></p>');
  });

  it('o texto de antes do editor vira parágrafos, como a vitrine mostrava', () => {
    expect(limparTextoRico('Primeiro parágrafo\ncom quebra.\n\n\nSegundo <com sinal>.')).toBe(
      '<p>Primeiro parágrafo com quebra.</p><p>Segundo &lt;com sinal&gt;.</p>',
    );
  });

  it('limpar de novo não muda nada', () => {
    for (const entrada of [
      '<p>a <strong> b</strong></p><ul><li>x<ul><li>y</li></ul></li></ul>',
      '<blockquote>solto<p>dentro</p></blockquote>',
      'texto simples\n\noutro',
      '<p><a href="https://site.test">x</a> <b><i>y</i></b></p>',
    ]) {
      const uma = limparTextoRico(entrada);
      expect(limparTextoRico(uma), entrada).toBe(uma);
    }
  });
});

describe('texto simples', () => {
  const html = '<h2>Título</h2><p>Primeiro <strong>parágrafo</strong>.</p><ul><li><p>um</p></li><li><p>dois</p></li></ul><blockquote><p>citação</p></blockquote>';

  it('tira a formatação, com uma linha em branco entre os blocos', () => {
    expect(textoSimples(html)).toBe('Título\n\nPrimeiro parágrafo.\n\num\ndois\n\ncitação');
    expect(textoSimples('<p><br></p>')).toBe('');
  });

  it('o primeiro parágrafo, também do texto de antes do editor', () => {
    expect(primeiroParagrafo(html)).toBe('Primeiro parágrafo.');
    expect(primeiroParagrafo('Um.\n\nDois.')).toBe('Um.');
    expect(primeiroParagrafo('<h2>Só título</h2>')).toBe('Só título');
    expect(primeiroParagrafo('')).toBe('');
  });

  it('a leitura devolve os blocos para a vitrine desenhar', () => {
    expect(lerTextoRico('<p>Oi <a href="/sobre">sobre</a></p>')).toEqual([
      { tipo: 'paragrafo', filhos: [{ tipo: 'texto', texto: 'Oi ' }, { tipo: 'link', href: '/sobre', filhos: [{ tipo: 'texto', texto: 'sobre' }] }] },
    ]);
  });
});

describe('htmlParaOEditor', () => {
  it('abre o HTML como está e o texto de antes em parágrafos', async () => {
    const { htmlParaOEditor } = await import('./texto-do-editor');
    expect(htmlParaOEditor('<p>Já é <strong>HTML</strong></p>')).toBe('<p>Já é <strong>HTML</strong></p>');
    expect(htmlParaOEditor('Um\ncom quebra.\n\nDois <b>.')).toBe('<p>Um com quebra.</p><p>Dois &lt;b&gt;.</p>');
    expect(htmlParaOEditor('  ')).toBe('');
    // O mesmo resultado da limpeza do servidor, para o texto de antes do editor.
    expect(htmlParaOEditor('Um\n\nDois & três')).toBe(limparTextoRico('Um\n\nDois & três'));
  });
});
