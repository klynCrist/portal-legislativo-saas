/**
 * Leitura de sites de Câmara em Joomla no modelo da GWS (Garcia Web Sites): notícias no K2,
 * documentos no Edocman, fichas de vereador e da Mesa em itens do K2 e a página inicial (menu
 * dos perfis e rodapé). Funções puras sobre o HTML (testes em joomla.test.ts); a busca das
 * páginas fica em importar-joomla.ts.
 */
import { conteudoDaClasse, conteudoDoElemento } from './html';
import { dataHoraPorExtenso, espacos, textoPuro } from './textos';

/** Endereço absoluto a partir de um href da página (com `&amp;` resolvido). */
export function enderecoAbsoluto(href: string, site: string): string {
  return new URL(href.replace(/&amp;/g, '&'), `${site}/`).href;
}

/** O miolo da página (o componente do Joomla), sem o menu lateral, que no Edocman tem a árvore inteira. */
export function componente(html: string): string {
  return conteudoDoElemento(html, 'sp-component') || html;
}

/** Link de perfil de vereador nos dois jeitos do modelo ("/perfil-do-vereador-x", "/perfil-da-ver-y"). */
export const PERFIL_DE_VEREADOR = /\/perfil-d[ao]-ver(?:eador[a]?)?[-/]/i;

/**
 * Primeiro endereço do próprio site, nos links da página, cujo caminho casa com o padrão: cada
 * câmara do modelo da GWS põe as páginas num lugar ("/todas-as-noticias", "/imprensa/todas-as-noticias").
 */
export function caminhoNoMenu(html: string, padrao: RegExp, site: string): string | null {
  const host = new URL(site).host;
  for (const marca of html.matchAll(/href="([^"#]+)"/g)) {
    let url: URL;
    try {
      url = new URL((marca[1] ?? '').replace(/&amp;/g, '&'), `${site}/`);
    } catch {
      continue;
    }
    let caminho = url.pathname;
    try {
      caminho = decodeURIComponent(caminho);
    } catch {
      // fica o caminho como veio
    }
    if (url.host === host && padrao.test(caminho)) return url.href;
  }
  return null;
}

// --- K2 (notícias e fichas) -------------------------------------------------

export interface ItemDaListaK2 {
  url: string;
  titulo: string;
}

/** Itens de uma página da lista do K2 (`catItemTitle`). */
export function itensDaListaK2(html: string, site: string): ItemDaListaK2[] {
  return [...componente(html).matchAll(/class="catItemTitle">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((marca) => ({
    url: enderecoAbsoluto(marca[1] ?? '', site),
    titulo: textoPuro(marca[2] ?? ''),
  }));
}

export interface CartaoDaListaK2 {
  url: string;
  titulo: string;
  /** Imagem do cartão, endereço absoluto. */
  imagem: string | null;
  /** Categoria do K2 escrita no cartão (na lista de vereadores, o cargo). */
  categoria: string | null;
}

/** Cartões de uma lista do K2 (ex.: os vereadores atuais, com foto, nome e o cargo como categoria). */
export function cartoesDaListaK2(html: string, site: string): CartaoDaListaK2[] {
  return componente(html)
    .split(/<div class="catItemView\b/)
    .slice(1)
    .flatMap((bloco) => {
      const titulo = /class="catItemTitle">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(bloco);
      if (!titulo) return [];
      const imagem = /class="catItemImage">[\s\S]*?<img[^>]+src="([^"]+)"/.exec(bloco)?.[1];
      const categoria = /class="catItemCategory">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/.exec(bloco)?.[1];
      return [
        {
          url: enderecoAbsoluto(titulo[1] ?? '', site),
          titulo: textoPuro(titulo[2] ?? ''),
          imagem: imagem ? enderecoAbsoluto(imagem, site) : null,
          categoria: categoria ? textoPuro(categoria) || null : null,
        },
      ];
    });
}

/** A maior versão (`_XL`) de uma imagem do cache do K2, a partir de outra (`_L`, `_M`...). */
export function imagemMaiorDoK2(url: string): string {
  return url.replace(/_(?:XS|S|M|L|Generic)\.(jpe?g|png|gif|webp)$/i, '_XL.$1');
}

export interface MembroComPerfil {
  /** Endereço do perfil do vereador (liga ao vereador sem depender de como o nome foi escrito). */
  url: string;
  cargo: string | null;
  nome: string;
}

export interface SecaoComPerfis {
  titulo: string;
  membros: MembroComPerfil[];
}

/** Rótulo de cargo sozinho ("Presidente", "1ª Secretário", "Relator", "Membro"). */
const SO_O_CARGO =
  /^(?:\d+\s*[º°ª]?\s*)?(?:vice[-\s]?presidente|presidente|secret[áa]ri[oa]|tesoureir[oa]|relator[a]?|revisor[a]?|membro|vogal|suplente)$/i;

/**
 * Seções do SP Page Builder com os membros, como vêm a página da Mesa e a das comissões em parte das
 * câmaras do modelo da GWS. O título da seção e o cargo de cada membro são do mesmo tipo
 * (`sppb-feature-box-title`); cada membro vem como: link do perfil (na foto), o cargo e o nome.
 */
export function secoesComPerfis(html: string, site: string): SecaoComPerfis[] {
  const miolo = componente(html).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const secoes: SecaoComPerfis[] = [];
  let secao: SecaoComPerfis | null = null;
  let membro: MembroComPerfil | null = null;
  const marcas = /<h3[^>]*class="[^"]*sppb-feature-box-title[^"]*"[^>]*>([\s\S]*?)<\/h3>|<a\b[^>]*\bhref="([^"]+)"[^>]*>|(?<=>)([^<>]+)(?=<)/g;
  for (const marca of miolo.matchAll(marcas)) {
    if (marca[1] !== undefined) {
      const titulo = textoPuro(marca[1]);
      if (SO_O_CARGO.test(titulo)) {
        if (membro) membro.cargo = titulo;
      } else if (titulo) {
        secao = { titulo, membros: [] };
        secoes.push(secao);
        membro = null;
      }
    } else if (marca[2] !== undefined) {
      if (!secao || !PERFIL_DE_VEREADOR.test(marca[2])) continue;
      const url = enderecoAbsoluto(marca[2], site);
      // A foto e o nome podem apontar para o mesmo perfil: é o mesmo membro.
      if (!membro || membro.url !== url || membro.nome) {
        membro = { url, cargo: null, nome: '' };
        secao.membros.push(membro);
      }
    } else if (membro && !membro.nome) {
      const texto = textoPuro(marca[3] ?? '');
      if (texto && texto.length <= 80 && !SO_O_CARGO.test(texto)) membro.nome = texto;
    }
  }
  return secoes;
}

/** Links de itens do K2 numa página (ex.: os biênios da Mesa, as legislaturas dos vereadores). */
export function linksDeItensK2(html: string, site: string): ItemDaListaK2[] {
  const vistos = new Map<string, ItemDaListaK2>();
  for (const marca of componente(html).matchAll(/<a href="([^"]*\/item\/\d+[^"#]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const url = enderecoAbsoluto(marca[1] ?? '', site);
    const titulo = textoPuro(marca[2] ?? '');
    if (titulo && !vistos.has(url)) vistos.set(url, { url, titulo });
  }
  return [...vistos.values()];
}

export interface ItemK2 {
  titulo: string;
  /** "AAAA-MM-DDTHH:MM", no horário local do site. */
  criadoEm: string | null;
  /** A imagem do item na maior versão (XL), endereço absoluto. */
  imagem: string | null;
  /** Introdução e texto completo, com os vídeos embutidos trocados por links. */
  corpo: string;
}

/**
 * Vídeo ou página embutida (iframe) vira link: a vitrine não carrega nada de fora antes do clique,
 * e o texto rico não aceita iframe.
 */
export function iframesEmLinks(html: string): string {
  return html.replace(/<iframe\b[^>]*\bsrc="([^"]+)"[^>]*>[\s\S]*?<\/iframe>/gi, (_, origem: string) => {
    const src = origem.replace(/&amp;/g, '&');
    let destino = src;
    let rotulo = 'Abrir o conteúdo incorporado';
    try {
      const url = new URL(src);
      if (/facebook\.com$/.test(url.hostname) && url.searchParams.get('href')) {
        destino = url.searchParams.get('href') ?? src;
        rotulo = 'Assista ao vídeo no Facebook';
      } else if (/youtube(-nocookie)?\.com$/.test(url.hostname) && url.pathname.startsWith('/embed/')) {
        destino = `https://www.youtube.com/watch?v=${url.pathname.slice('/embed/'.length)}`;
        rotulo = 'Assista ao vídeo no YouTube';
      }
    } catch {
      return '';
    }
    return /^https?:\/\//i.test(destino) ? `<p><a href="${destino.replace(/"/g, '&quot;')}">${rotulo}</a></p>` : '';
  });
}

export function lerItemK2(html: string, site: string): ItemK2 {
  const miolo = componente(html);
  const imagem = /<span class="itemImage">\s*<a[^>]+href="([^"]+)"/.exec(miolo)?.[1] ?? /<span class="itemImage">[\s\S]*?<img[^>]+src="([^"]+)"/.exec(miolo)?.[1];
  const corpo = `${conteudoDaClasse(miolo, 'itemIntroText')}${conteudoDaClasse(miolo, 'itemFullText')}`.trim();
  return {
    titulo: textoPuro(/<h2 class="itemTitle">([\s\S]*?)<\/h2>/.exec(miolo)?.[1] ?? ''),
    criadoEm: dataHoraPorExtenso(textoPuro(/<span class="itemDateCreated">([\s\S]*?)<\/span>/.exec(miolo)?.[1] ?? '')),
    imagem: imagem ? enderecoAbsoluto(imagem, site) : null,
    corpo: iframesEmLinks(corpo),
  };
}

// --- Edocman (documentos) ------------------------------------------------------

export interface CategoriaEdocman {
  url: string;
  titulo: string;
  total: number;
}

export interface DocumentoEdocman {
  titulo: string;
  /** Página de detalhes. */
  url: string;
  /** Endereço de download do arquivo. */
  download: string;
  /** Quando o arquivo foi postado no site ("AAAA-MM-DDTHH:MM"): não é a data do documento. */
  postadoEm: string | null;
}

/** Subcategorias e documentos de uma página do Edocman (peça com `?limit=0` para vir tudo). */
export function lerPaginaEdocman(html: string, site: string): { categorias: CategoriaEdocman[]; documentos: DocumentoEdocman[] } {
  const miolo = componente(html);
  const categorias = [
    ...miolo.matchAll(/<a href="([^"]+)" class="edocman-category-title-link"[^>]*>\s*([\s\S]*?)<small>\(\s*(\d+)/g),
  ].map((marca) => ({ url: enderecoAbsoluto(marca[1] ?? '', site), titulo: textoPuro(marca[2] ?? ''), total: Number(marca[3]) }));
  const documentos = miolo
    .split(/<div class="edocman-document\b/)
    .slice(1)
    .flatMap((bloco) => {
      const titulo = /<a href="([^"]+)"[^>]*class="edocman-document-title-link"[^>]*>([\s\S]*?)<\/a>/.exec(bloco);
      const download = /<a[^>]+href="([^"]+\/download)"/.exec(bloco)?.[1];
      if (!titulo || !download) return [];
      const postado = /class="dateinformation">([\s\S]*?)<\/div>/.exec(bloco)?.[1];
      return [
        {
          titulo: textoPuro(titulo[2] ?? ''),
          url: enderecoAbsoluto(titulo[1] ?? '', site),
          download: enderecoAbsoluto(download, site),
          postadoEm: postado ? dataHoraPorExtenso(textoPuro(postado)) : null,
        },
      ];
    });
  return { categorias, documentos };
}

// --- Fichas de vereador e da Mesa ------------------------------------------------

export interface FichaDePessoa {
  /** Cargo escrito antes da ficha (na página da Mesa), como veio. */
  cargo: string | null;
  nome: string;
  nomeDeUrna: string | null;
  /** Como veio ("Partido dos Trabalhadores - PT"). */
  partido: string | null;
  /** Endereço absoluto da foto que vem antes da ficha. */
  foto: string | null;
}

const CARGO_DA_MESA = /^(?:presidente|vice[-\s]?presidente|\d+\s*[º°ª]?\s*(?:secret[áa]ri[oa]|tesoureir[oa])|secret[áa]ri[oa].*|tesoureir[oa].*)$/i;

/**
 * Fichas "Nome: / Nome de Urna: / Partido:" de uma página do K2, na ordem: cada uma com a foto e o
 * cargo (PRESIDENTE, 1° SECRETÁRIO...) que aparecem antes dela.
 */
export function fichasDePessoas(html: string, site: string): FichaDePessoa[] {
  const texto = componente(html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/gi, (_, src: string) => `\n[[foto:${src}]]\n`)
    .replace(/<br\s*\/?>|<\/(?:p|div|h\d|li|tr|td)>/gi, '\n');
  const fichas: FichaDePessoa[] = [];
  let foto: string | null = null;
  let cargo: string | null = null;
  let atual: FichaDePessoa | null = null;
  for (const bruta of texto.split('\n')) {
    const fotoNaLinha = /^\s*\[\[foto:(.+)\]\]\s*$/.exec(bruta);
    if (fotoNaLinha) {
      foto = enderecoAbsoluto(fotoNaLinha[1] ?? '', site);
      continue;
    }
    const linha = textoPuro(bruta);
    if (!linha) continue;
    const campo = /^(Nome de Urna|Nome|Partido)\s*:\s*(.*)$/i.exec(linha);
    if (campo) {
      const rotulo = (campo[1] ?? '').toLowerCase();
      const valor = espacos(campo[2] ?? '');
      if (rotulo === 'nome') {
        atual = { cargo, nome: valor, nomeDeUrna: null, partido: null, foto };
        fichas.push(atual);
        foto = null;
        cargo = null;
      } else if (atual && rotulo === 'nome de urna') {
        atual.nomeDeUrna = valor || null;
      } else if (atual && rotulo === 'partido') {
        atual.partido = valor || null;
      }
      continue;
    }
    if (linha.length <= 30 && CARGO_DA_MESA.test(linha)) cargo = linha;
  }
  return fichas.filter((ficha) => ficha.nome);
}

// --- Página inicial ---------------------------------------------------------------

export interface PerfilDoMenu {
  url: string;
  /** Nome como o menu do site mostra (ex.: "Adauto Luiz"). */
  nome: string;
}

const ROTULO_DE_CARGO = /^(?:vereador[a]?|presidente|vice[-\s]?presidente|\d+\s*[º°ª]?\s*secret[áa]ri[oa])$/i;

/** Os perfis de vereador do menu (o mesmo link aparece com o cargo e com o nome: fica o nome). */
export function perfisDoMenu(html: string, site: string): PerfilDoMenu[] {
  const perfis = new Map<string, PerfilDoMenu>();
  for (const marca of html.matchAll(/<a[^>]+href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    if (!PERFIL_DE_VEREADOR.test(marca[1] ?? '')) continue;
    const nome = textoPuro(marca[2] ?? '');
    if (!nome || ROTULO_DE_CARGO.test(nome)) continue;
    const url = enderecoAbsoluto(marca[1] ?? '', site);
    if (!perfis.has(url)) perfis.set(url, { url, nome });
  }
  return [...perfis.values()];
}

/** "Endereço: Avenida Augusto Leverger, Nº 1440, ..." do rodapé (até o CEP, quando tem). */
export function enderecoDoRodape(html: string): string | null {
  const texto = textoPuro(html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, ''));
  const comCep = /Endere[çc]o\s*:\s*([^#{}]{10,160}?\bCEP\s*:?\s*[\d.]{5,6}-?\d{3})/i.exec(texto)?.[1];
  const semCep = /Endere[çc]o\s*:\s*([^#{}]{10,160}?)(?=\s*(?:#|\(\d|Telefone|Fone|E-?mail|Hor[áa]rio|$))/i.exec(texto)?.[1];
  return (comCep ?? semCep)?.trim() ?? null;
}

/** Telefone e e-mails dos links `tel:` e `mailto:` da página (o e-mail do domínio .leg.br primeiro). */
export function contatosDaPagina(html: string): { telefone: string | null; email: string | null } {
  const telefone = /href="tel:([^"]+)"/i.exec(html)?.[1] ?? null;
  const emails = [...html.matchAll(/href="mailto:([^"?]+)"/gi)].map((marca) => (marca[1] ?? '').trim().toLowerCase());
  return { telefone, email: emails.find((email) => email.endsWith('.leg.br')) ?? emails[0] ?? null };
}
