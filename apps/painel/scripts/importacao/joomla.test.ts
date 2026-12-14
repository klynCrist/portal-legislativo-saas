import { describe, expect, it } from 'vitest';
import {
  caminhoNoMenu,
  cartoesDaListaK2,
  contatosDaPagina,
  enderecoDoRodape,
  fichasDePessoas,
  iframesEmLinks,
  imagemMaiorDoK2,
  itensDaListaK2,
  lerItemK2,
  lerPaginaEdocman,
  linksDeItensK2,
  perfisDoMenu,
  secoesComPerfis,
} from './joomla';

const SITE = 'https://www.camara.mt.leg.br';
const pagina = (miolo: string) => `<html><body><div id="sp-left">menu lateral</div><div id="sp-component" class="col-lg-9 ">${miolo}</div><div id="sp-footer">rodapé</div></body></html>`;

describe('K2', () => {
  it('lê a lista de itens', () => {
    const html = pagina(`
      <div class="catItemHeader"><h3 class="catItemTitle"> <a href="/noticias/item/10-sessao-de-abertura"> Sess&atilde;o de abertura </a> </h3>
      <span class="catItemDateCreated"> Fevereiro 20, 2026 </span></div>
      <div class="catItemHeader"><h3 class="catItemTitle"> <a href="/noticias/item/9-posse"> Posse </a> </h3></div>`);
    expect(itensDaListaK2(html, SITE)).toEqual([
      { url: `${SITE}/noticias/item/10-sessao-de-abertura`, titulo: 'Sessão de abertura' },
      { url: `${SITE}/noticias/item/9-posse`, titulo: 'Posse' },
    ]);
  });

  it('lê o item: título, data, imagem maior e texto, com o vídeo virando link', () => {
    const html = pagina(`
      <span class="itemDateCreated"> Terça, 25 Agosto 2026 09:02 </span>
      <h2 class="itemTitle"> Mutirão de saúde na comunidade </h2>
      <div class="itemBody">
        <div class="itemImageBlock"><span class="itemImage"><a href="/media/k2/items/cache/abc_XL.jpg"><img src="/media/k2/items/cache/abc_L.jpg" alt="" /></a></span></div>
        <div class="itemIntroText"><p>Primeiro parágrafo.</p></div>
        <div class="itemFullText"><iframe src="https://www.facebook.com/plugins/video.php?height=476&amp;href=https%3A%2F%2Fwww.facebook.com%2Fcamara%2Fvideos%2F123%2F&amp;width=267"></iframe></div>
      </div>`);
    expect(lerItemK2(html, SITE)).toEqual({
      titulo: 'Mutirão de saúde na comunidade',
      criadoEm: '2026-08-25T09:02',
      imagem: `${SITE}/media/k2/items/cache/abc_XL.jpg`,
      corpo: '<p>Primeiro parágrafo.</p><p><a href="https://www.facebook.com/camara/videos/123/">Assista ao vídeo no Facebook</a></p>',
    });
  });

  it('troca o YouTube embutido pelo link do vídeo e some com o que não for http', () => {
    expect(iframesEmLinks('<iframe src="https://www.youtube.com/embed/abc123" width="560"></iframe>')).toBe(
      '<p><a href="https://www.youtube.com/watch?v=abc123">Assista ao vídeo no YouTube</a></p>',
    );
    expect(iframesEmLinks('<iframe src="javascript:alert(1)"></iframe>')).toBe('');
  });

  it('acha os links de itens numa página de categoria', () => {
    const html = pagina('<a href="/mesa-diretora/item/2819-mesa-2025">Mesa Diretora - Biênio de 2025 a 2026</a><a href="/mesa-diretora/item/2788-mesa-2023">Mesa Diretora - Biênio de 2023 a 2024</a>');
    expect(linksDeItensK2(html, SITE).map((item) => item.titulo)).toEqual(['Mesa Diretora - Biênio de 2025 a 2026', 'Mesa Diretora - Biênio de 2023 a 2024']);
  });
});

describe('Edocman', () => {
  it('lê subcategorias e documentos, com a data em que o arquivo foi postado', () => {
    const html = pagina(`
      <div class="edocman-category"><h3 class="edocman-category-title"><a href="/leis/leis-2026" class="edocman-category-title-link"> Leis 2026 <small>( 13 Documentos )</small></a></h3></div>
      <div class="edocman-document "><div class="edocman-box-heading clearfix"><h3 class="edocman-document-title pull-left">
        <a href="/leis/leis-2026/2491-lei-n-778" title="LEI Nº 778" class="edocman-document-title-link" aria-label="LEI Nº 778"> LEI Nº 778 - Fundo Municipal do Idoso </a>
        <div class="sizeinformation"><i></i>&nbsp;52.32 KB </div>
        <div class="dateinformation"><i></i>&nbsp;Ter, 26 Maio 2026, 08:14 </div></h3></div>
        <div class="edocman-taskbar"><ul><li><a class="btn" href="/leis/2491-lei-n-778/download">Baixar</a></li></ul></div>
      </div>`);
    expect(lerPaginaEdocman(html, SITE)).toEqual({
      categorias: [{ url: `${SITE}/leis/leis-2026`, titulo: 'Leis 2026', total: 13 }],
      documentos: [
        {
          titulo: 'LEI Nº 778 - Fundo Municipal do Idoso',
          url: `${SITE}/leis/leis-2026/2491-lei-n-778`,
          download: `${SITE}/leis/2491-lei-n-778/download`,
          postadoEm: '2026-05-26T08:14',
        },
      ],
    });
  });
});

describe('fichas', () => {
  it('lê as fichas com a foto e o cargo de antes, sem guardar a data de nascimento', () => {
    const html = pagina(`
      <p>PRESIDENTE</p>
      <p><sub><sup><span><img src="/arquivos/vereadores/ana.jpg" alt="foto de outra pessoa" />Nome:<strong> ANA MARIA DA SILVA</strong></span></sup></sub></p>
      <p>Nome de Urna: <strong>Ana da Saúde</strong></p><p><strong>Data de Nas.:</strong> 10/03/1971</p>
      <p><strong>Partido:</strong> Partido dos Trabalhadores - PT</p>
      <p>1° SECRETÁRIO</p>
      <p><img src="/arquivos/vereadores/joao.jpg" />Nome: João Pedro</p><p>Partido: Progressistas - PP</p>`);
    expect(fichasDePessoas(html, SITE)).toEqual([
      { cargo: 'PRESIDENTE', nome: 'ANA MARIA DA SILVA', nomeDeUrna: 'Ana da Saúde', partido: 'Partido dos Trabalhadores - PT', foto: `${SITE}/arquivos/vereadores/ana.jpg` },
      { cargo: '1° SECRETÁRIO', nome: 'João Pedro', nomeDeUrna: null, partido: 'Progressistas - PP', foto: `${SITE}/arquivos/vereadores/joao.jpg` },
    ]);
  });
});

describe('modelo com cartões e blocos (vereadores, Mesa e comissões ligados pelo perfil)', () => {
  it('lê os cartões da lista de vereadores, com a foto na maior versão', () => {
    const html = pagina(`
      <div class="itemContainer"><div class="catItemView groupLeading">
        <div class="catItemImageBlock"><span class="catItemImage"><a href="/perfil-do-ver-ana" title="Ana"><img src="/media/k2/items/cache/abc_L.jpg" alt="Ana" /></a></span>
        <div class="catItemCategory"><a href="/a-camara/atuais-vereadores/itemlist/category/53-presidente">Presidente</a></div></div>
        <div class="catItemHeader"><h3 class="catItemTitle"><a href="/perfil-do-ver-ana"> Ana </a></h3></div>
      </div></div>`);
    const [cartao] = cartoesDaListaK2(html, SITE);
    expect(cartao).toEqual({ url: `${SITE}/perfil-do-ver-ana`, titulo: 'Ana', imagem: `${SITE}/media/k2/items/cache/abc_L.jpg`, categoria: 'Presidente' });
    expect(imagemMaiorDoK2(cartao?.imagem ?? '')).toBe(`${SITE}/media/k2/items/cache/abc_XL.jpg`);
  });

  it('lê as seções com o cargo e o nome de cada membro, ligados pelo link do perfil', () => {
    const membro = (perfil: string, cargo: string, nome: string) =>
      `<div class="nspArt nspCol1" style="padding:10px"><a href="/perfil-do-ver-${perfil}" class="nspImageWrapper"><img src="/x.jpg" /></a></div>` +
      `<h3 class="sppb-addon-title sppb-feature-box-title">${cargo} </h3><div class="sppb-addon-text">${nome}</div>`;
    const html = pagina(
      `<h3 class="sppb-addon-title sppb-feature-box-title">MESA DIRETORA - BIÊNIO 2025/2026</h3>${membro('ana', 'Presidente', 'Ana')}${membro('joao', '1ª Secretário', 'João')}` +
        `<h3 class="sppb-addon-title sppb-feature-box-title">MESA DIRETORA - BIÊNIO 2023/2024</h3>${membro('bia', 'Presidente', 'Bia')}`,
    );
    expect(secoesComPerfis(html, SITE)).toEqual([
      {
        titulo: 'MESA DIRETORA - BIÊNIO 2025/2026',
        membros: [
          { url: `${SITE}/perfil-do-ver-ana`, cargo: 'Presidente', nome: 'Ana' },
          { url: `${SITE}/perfil-do-ver-joao`, cargo: '1ª Secretário', nome: 'João' },
        ],
      },
      { titulo: 'MESA DIRETORA - BIÊNIO 2023/2024', membros: [{ url: `${SITE}/perfil-do-ver-bia`, cargo: 'Presidente', nome: 'Bia' }] },
    ]);
  });

  it('acha a página pelo caminho no menu, em qualquer pasta do site', () => {
    const html = '<a href="/imprensa/todas-as-noticias">Notícias</a><a href="https://outro.site/todas-as-noticias">fora</a><a href="/a-camara/ex-vereadores">Ex</a><a href="/a-camara/atuais-vereadores">Atuais</a>';
    expect(caminhoNoMenu(html, /\/todas-as-noticias$/, SITE)).toBe(`${SITE}/imprensa/todas-as-noticias`);
    expect(caminhoNoMenu(html, /\/(?:atuais-)?vereadores$/, SITE)).toBe(`${SITE}/a-camara/atuais-vereadores`);
    expect(caminhoNoMenu(html, /\/mesa-diretora$/, SITE)).toBeNull();
  });
});

describe('página inicial', () => {
  it('lê os perfis do menu (o nome, não o cargo), o endereço do rodapé e os contatos', () => {
    const html = `
      <a href="/perfil-do-vereador-ana">Presidente</a><a href="/perfil-do-vereador-ana">Ana&nbsp;Maria</a>
      <a href="/perfil-da-ver-bia">2° Secretária</a><a href="/perfil-da-ver-bia">Bia</a>
      <div id="sp-footer"><p>Endereço: Avenida Central, Nº 100, Exemplo - MT, Cep: 78.000-000</p><style>#x { color: red; }</style>
      <a href="tel:(65)3000-0000">(65) 3000-0000</a><a href="mailto:camara@gmail.com">e-mail</a><a href="mailto:camara@exemplo.mt.leg.br">e-mail</a></div>`;
    expect(perfisDoMenu(html, SITE)).toEqual([
      { url: `${SITE}/perfil-do-vereador-ana`, nome: 'Ana Maria' },
      { url: `${SITE}/perfil-da-ver-bia`, nome: 'Bia' },
    ]);
    expect(enderecoDoRodape(html)).toBe('Avenida Central, Nº 100, Exemplo - MT, Cep: 78.000-000');
    expect(contatosDaPagina(html)).toEqual({ telefone: '(65)3000-0000', email: 'camara@exemplo.mt.leg.br' });
  });
});
