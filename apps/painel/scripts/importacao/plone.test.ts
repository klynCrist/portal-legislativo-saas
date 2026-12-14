import { describe, expect, it } from 'vitest';
import { conteudoDoElemento, linksDoCorpo } from './html';
import { itensDaPasta, lerPagina, proximaPaginaDaPasta, tiposNaNavegacao } from './plone';

const PASTA = `
<div id="content-core">
  <div class="tileItem visualIEFloatFix">
    <h2 class="tileHeadline">
      <a href="http://www.camara.mt.leg.br/institucional/noticias/sessao-de-abertura" class="summary url">Sess&atilde;o de abertura</a>
    </h2>
    <p class="tileBody"><span class="description">Primeira sessão do ano.</span></p>
  </div>
  <div class="tileItem visualIEFloatFix">
    <h2 class="tileHeadline">
      <a href="https://www.camara.mt.leg.br/leis/lei-1-2026.pdf/view" class="summary url">Lei nº 1 de 2 de março de 2026.pdf</a>
    </h2>
  </div>
</div>
<div class="listingBar"><span class="next"><a href="https://www.camara.mt.leg.br/institucional/noticias?b_start:int=20&amp;x=1">Próximos 20 itens</a></span></div>`;

describe('itensDaPasta', () => {
  it('lê título, descrição e endereço; arquivo vem sem o "/view"', () => {
    expect(itensDaPasta(PASTA)).toEqual([
      {
        url: 'https://www.camara.mt.leg.br/institucional/noticias/sessao-de-abertura',
        id: 'sessao-de-abertura',
        titulo: 'Sessão de abertura',
        descricao: 'Primeira sessão do ano.',
        ehArquivo: false,
      },
      {
        url: 'https://www.camara.mt.leg.br/leis/lei-1-2026.pdf',
        id: 'lei-1-2026.pdf',
        titulo: 'Lei nº 1 de 2 de março de 2026.pdf',
        descricao: '',
        ehArquivo: true,
      },
    ]);
  });

  it('acha o próximo lote da listagem', () => {
    expect(proximaPaginaDaPasta(PASTA)).toBe('https://www.camara.mt.leg.br/institucional/noticias?b_start:int=20&x=1');
    expect(proximaPaginaDaPasta('<div></div>')).toBeNull();
  });
});

describe('tiposNaNavegacao', () => {
  it('lê o tipo de conteúdo de cada link da navegação', () => {
    const html =
      '<a href="https://www.camara.mt.leg.br/noticias/posse" class="state-published contenttype-news-item" title="">Posse</a>' +
      '<a href="https://www.camara.mt.leg.br/noticias/edital" class="state-published contenttype-document" title="">Edital</a>';
    expect(Object.fromEntries(tiposNaNavegacao(html))).toEqual({
      'https://www.camara.mt.leg.br/noticias/posse': 'news-item',
      'https://www.camara.mt.leg.br/noticias/edital': 'document',
    });
  });
});

describe('conteudoDoElemento', () => {
  it('acompanha as <div> aninhadas até fechar o elemento', () => {
    const html = '<div id="a"><p>um</p><div class="b"><p>dois</p></div><p>três</p></div><p>fora</p>';
    expect(conteudoDoElemento(html, 'a')).toBe('<p>um</p><div class="b"><p>dois</p></div><p>três</p>');
    expect(conteudoDoElemento(html, 'nao-existe')).toBe('');
  });

  it('com sufixo, acha o texto das pastas do Plone (id com código no fim)', () => {
    const html = '<div class="" id="parent-fieldname-text-71237bbd"><p>Portal</p></div>';
    expect(conteudoDoElemento(html, 'parent-fieldname-text')).toBe('');
    expect(conteudoDoElemento(html, 'parent-fieldname-text', true)).toBe('<p>Portal</p>');
  });
});

describe('lerPagina', () => {
  it('lê os campos de uma notícia do Portal Modelo', () => {
    const html = `
      <div id="content">
        <h1 id="parent-fieldname-title" class="documentFirstHeading">Posse da nova Mesa</h1>
        <div class="documentByLine">
          <span class="documentAuthor">por <a href="https://www.camara.mt.leg.br/author/adm">adm</a> —</span>
          <span class="documentPublished"><span>publicado</span> 02/01/2025 09h30, </span>
          <span class="documentModified"><span>última modificação</span> 03/01/2025 10h00</span>
        </div>
        <div id="parent-fieldname-description" class="documentDescription">Vereadores tomaram posse.</div>
        <div id="content-core">
          <div class="newsImageContainer">
            <a href="x/image/image_view_fullscreen" id="parent-fieldname-image"><img src="x/image_mini" alt="" /></a>
            <p class="discreet"><span id="parent-fieldname-imageCaption">Plenário lotado na posse</span></p>
          </div>
          <div id="parent-fieldname-text" class="plain"><p>Texto <strong>da</strong> notícia.</p><div><p>Mais</p></div></div>
        </div>
      </div>`;
    expect(lerPagina(html)).toEqual({
      titulo: 'Posse da nova Mesa',
      descricao: 'Vereadores tomaram posse.',
      publicadoEm: '2025-01-02T09:30',
      modificadoEm: '2025-01-03T10:00',
      corpo: '<p>Texto <strong>da</strong> notícia.</p><div><p>Mais</p></div>',
      temImagem: true,
      legenda: 'Plenário lotado na posse',
      janela: null,
    });
  });
});

describe('linksDoCorpo', () => {
  it('fica com os links de verdade e passa os do Interlegis para https', () => {
    const corpo =
      '<a href="http://www.camara.mt.leg.br/edital.pdf">Edital</a> <a href="#topo">topo</a> ' +
      '<a href="https://twitter.com/intent/tweet">Tweet</a> <a href="mailto:x@y.br">e-mail</a> ' +
      '<a href="https://transparencia.exemplo.com.br/camara">Portal da Transparência</a>';
    expect(linksDoCorpo(corpo)).toEqual([
      { url: 'https://www.camara.mt.leg.br/edital.pdf', texto: 'Edital' },
      { url: 'https://transparencia.exemplo.com.br/camara', texto: 'Portal da Transparência' },
    ]);
  });
});
