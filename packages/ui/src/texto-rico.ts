/**
 * Texto rico (notícias, bloco Texto, "Sobre" da Câmara e biografias dos vereadores).
 *
 * O editor do painel produz HTML; aqui ele é lido por uma lista do que é permitido:
 * parágrafo, subtítulo e subtítulo menor, listas com marcador e numeradas, citação,
 * negrito, itálico, quebra de linha e link (só para o portal, sites, e-mail e telefone).
 * O resto vira texto simples ou some: script, estilo, imagem, moldura, atributos.
 *
 * A mesma leitura serve para gravar (`limparTextoRico`, o HTML canônico) e para a vitrine
 * desenhar os blocos sem innerHTML. Texto de antes do editor (parágrafos separados por
 * linha em branco) continua valendo: cada parágrafo vira um parágrafo.
 *
 * Só no servidor: usa o htmlparser2.
 */
import { type ChildNode, isTag, isText } from 'domhandler';
import { parseDocument } from 'htmlparser2';
import { enderecoDoLink } from './links';
import { PARECE_HTML } from './texto-do-editor';

export type NoEmLinha =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'quebra' }
  | { tipo: 'negrito' | 'italico'; filhos: NoEmLinha[] }
  | { tipo: 'link'; href: string; filhos: NoEmLinha[] };

export type BlocoDoTexto =
  | { tipo: 'paragrafo' | 'subtitulo' | 'subtitulo-menor'; filhos: NoEmLinha[] }
  | { tipo: 'citacao'; blocos: BlocoDoTexto[] }
  | { tipo: 'lista' | 'lista-numerada'; itens: BlocoDoTexto[][] };

/** Some com tudo o que tem dentro. */
const REMOVIDOS = new Set([
  'script', 'style', 'template', 'noscript', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet',
  'svg', 'math', 'head', 'title', 'meta', 'link', 'base', 'img', 'picture', 'video', 'audio', 'source',
  'track', 'canvas', 'map', 'area', 'form', 'input', 'button', 'select', 'option', 'optgroup', 'textarea',
  'datalist', 'output', 'progress', 'meter', 'dialog', 'slot', 'xml',
]);
/** Agrupam blocos (o conteúdo continua; a caixa some). */
const CONTEINERES = new Set([
  'html', 'body', 'div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'nav', 'figure', 'figcaption',
  'center', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'dl', 'details', 'summary', 'address', 'fieldset', 'legend',
  'hgroup', 'search', 'li',
]);
/** Viram parágrafo (célula de tabela, termo de lista de definição, texto pré-formatado). */
const PARAGRAFOS = new Set(['p', 'td', 'th', 'dt', 'dd', 'pre', 'caption']);
const SUBTITULOS: Record<string, 'subtitulo' | 'subtitulo-menor'> = {
  h1: 'subtitulo',
  h2: 'subtitulo',
  h3: 'subtitulo-menor',
  h4: 'subtitulo-menor',
  h5: 'subtitulo-menor',
  h6: 'subtitulo-menor',
};
/** Dentro de uma linha, quebram o texto: viram espaço, para as palavras não grudarem. */
const BLOCOS_NA_LINHA = new Set([...CONTEINERES, ...PARAGRAFOS, ...Object.keys(SUBTITULOS), 'blockquote', 'ul', 'ol', 'hr']);

// --- Leitura -------------------------------------------------------------------------

/** Os blocos do texto, só com o que é permitido. Vazio, nada. */
export function lerTextoRico(valor: string | null | undefined): BlocoDoTexto[] {
  if (!valor?.trim()) return [];
  if (!PARECE_HTML.test(valor)) return paragrafosDeTextoSimples(valor);
  return arrumarBlocos(lerBlocos(parseDocument(valor).children));
}

function paragrafosDeTextoSimples(texto: string): BlocoDoTexto[] {
  return texto
    .split(/\n\s*\n/)
    .map((paragrafo) => paragrafo.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((paragrafo) => ({ tipo: 'paragrafo', filhos: [{ tipo: 'texto', texto: paragrafo }] }));
}

function lerBlocos(nos: ChildNode[]): BlocoDoTexto[] {
  const blocos: BlocoDoTexto[] = [];
  let linha: NoEmLinha[] = [];
  const fecharLinha = () => {
    if (linha.length > 0) blocos.push({ tipo: 'paragrafo', filhos: linha });
    linha = [];
  };

  for (const no of nos) {
    if (isText(no)) {
      linha.push({ tipo: 'texto', texto: no.data });
      continue;
    }
    if (!isTag(no)) continue; // comentário, instrução, CDATA
    const nome = no.name.toLowerCase();
    if (REMOVIDOS.has(nome)) continue;

    const subtitulo = SUBTITULOS[nome];
    if (subtitulo) {
      fecharLinha();
      blocos.push({ tipo: subtitulo, filhos: lerEmLinha(no.children, false) });
    } else if (nome === 'blockquote') {
      fecharLinha();
      blocos.push({ tipo: 'citacao', blocos: lerBlocos(no.children) });
    } else if (nome === 'ul' || nome === 'ol') {
      fecharLinha();
      blocos.push({ tipo: nome === 'ul' ? 'lista' : 'lista-numerada', itens: lerItens(no.children) });
    } else if (PARAGRAFOS.has(nome) || CONTEINERES.has(nome)) {
      // Parágrafo com bloco dentro (o Word cola assim): cada pedaço vira o seu bloco.
      fecharLinha();
      blocos.push(...lerBlocos(no.children));
    } else if (nome === 'hr') {
      fecharLinha();
    } else {
      linha.push(...lerEmLinha([no], false));
    }
  }
  fecharLinha();
  return blocos;
}

function lerItens(nos: ChildNode[]): BlocoDoTexto[][] {
  const itens: BlocoDoTexto[][] = [];
  let solto: ChildNode[] = [];
  const fecharSolto = () => {
    if (solto.length > 0) itens.push(lerBlocos(solto));
    solto = [];
  };
  for (const no of nos) {
    if (isTag(no) && no.name.toLowerCase() === 'li') {
      fecharSolto();
      itens.push(lerBlocos(no.children));
    } else {
      // Texto ou lista direto dentro da lista (HTML colado): vira um item.
      solto.push(no);
    }
  }
  fecharSolto();
  return itens;
}

function lerEmLinha(nos: ChildNode[], dentroDeLink: boolean): NoEmLinha[] {
  const resultado: NoEmLinha[] = [];
  for (const no of nos) {
    if (isText(no)) {
      resultado.push({ tipo: 'texto', texto: no.data });
      continue;
    }
    if (!isTag(no)) continue;
    const nome = no.name.toLowerCase();
    if (REMOVIDOS.has(nome)) continue;

    if (nome === 'br') {
      resultado.push({ tipo: 'quebra' });
    } else if (nome === 'strong' || nome === 'b') {
      resultado.push({ tipo: 'negrito', filhos: lerEmLinha(no.children, dentroDeLink) });
    } else if (nome === 'em' || nome === 'i') {
      resultado.push({ tipo: 'italico', filhos: lerEmLinha(no.children, dentroDeLink) });
    } else if (nome === 'a') {
      const filhos = lerEmLinha(no.children, true);
      const href = dentroDeLink ? null : enderecoDoLink(no.attribs.href);
      if (href) resultado.push({ tipo: 'link', href, filhos });
      else resultado.push(...filhos); // link sem endereço aceito: fica o texto
    } else if (BLOCOS_NA_LINHA.has(nome)) {
      resultado.push({ tipo: 'texto', texto: ' ' }, ...lerEmLinha(no.children, dentroDeLink), { tipo: 'texto', texto: ' ' });
    } else {
      // span, font, u, sub, sup, code, mark, abbr...: fica o conteúdo, sem a marcação.
      resultado.push(...lerEmLinha(no.children, dentroDeLink));
    }
  }
  return resultado;
}

// --- Arrumação: espaços, vazios e o que cabe onde -------------------------------------

function arrumarBlocos(blocos: BlocoDoTexto[]): BlocoDoTexto[] {
  const arrumados: BlocoDoTexto[] = [];
  for (const bloco of blocos) {
    if (bloco.tipo === 'citacao') {
      const dentro = arrumarBlocos(bloco.blocos);
      if (dentro.length > 0) arrumados.push({ tipo: 'citacao', blocos: dentro });
    } else if ('itens' in bloco) {
      const itens = bloco.itens.map(arrumarBlocos).filter((item) => item.length > 0);
      if (itens.length > 0) arrumados.push({ tipo: bloco.tipo, itens });
    } else {
      const filhos = arrumarLinha(bloco.filhos);
      if (filhos.length > 0) arrumados.push({ tipo: bloco.tipo, filhos });
    }
  }
  return arrumados;
}

/**
 * Espaços como o navegador mostra (e como o editor grava): sequências viram um espaço,
 * sem espaço no começo e no fim do bloco nem quebra de linha sobrando nas pontas.
 */
function arrumarLinha(nos: NoEmLinha[]): NoEmLinha[] {
  const estado = { espaco: true };
  const juntos = tirarEspacosRepetidos(nos, estado);
  return aparar(juntos);
}

function tirarEspacosRepetidos(nos: NoEmLinha[], estado: { espaco: boolean }): NoEmLinha[] {
  const resultado: NoEmLinha[] = [];
  for (const no of nos) {
    if (no.tipo === 'texto') {
      let texto = no.texto.replace(/[\s ]+/g, ' ');
      if (estado.espaco) texto = texto.replace(/^ /, '');
      if (!texto) continue;
      estado.espaco = texto.endsWith(' ');
      const anterior = resultado.at(-1);
      if (anterior?.tipo === 'texto') anterior.texto += texto;
      else resultado.push({ tipo: 'texto', texto });
    } else if (no.tipo === 'quebra') {
      tirarEspacoDoFim(resultado);
      resultado.push(no);
      estado.espaco = true;
    } else {
      const filhos = tirarEspacosRepetidos(no.filhos, estado);
      if (filhos.some(temConteudo)) resultado.push({ ...no, filhos });
      else resultado.push(...filhos.filter((filho) => filho.tipo === 'texto')); // fica o espaço, se houver
    }
  }
  return resultado;
}

function temConteudo(no: NoEmLinha): boolean {
  if (no.tipo === 'texto') return no.texto.trim() !== '';
  if (no.tipo === 'quebra') return false;
  return no.filhos.some(temConteudo);
}

function tirarEspacoDoFim(nos: NoEmLinha[]): void {
  const ultimo = nos.at(-1);
  if (!ultimo) return;
  if (ultimo.tipo === 'texto') {
    ultimo.texto = ultimo.texto.replace(/ $/, '');
    if (!ultimo.texto) nos.pop();
  } else if (ultimo.tipo !== 'quebra') {
    tirarEspacoDoFim(ultimo.filhos);
    if (ultimo.filhos.length === 0) nos.pop();
  }
}

/** Sem quebras nas pontas, sem espaço no fim; sem texto, o bloco fica vazio. */
function aparar(nos: NoEmLinha[]): NoEmLinha[] {
  const resultado = [...nos];
  while (resultado[0]?.tipo === 'quebra') resultado.shift();
  for (;;) {
    tirarEspacoDoFim(resultado);
    if (resultado.at(-1)?.tipo === 'quebra') resultado.pop();
    else break;
  }
  return resultado.some(temConteudo) ? resultado : [];
}

// --- Saída ---------------------------------------------------------------------------

/** O HTML canônico do texto (o que o painel grava). Sem texto, string vazia. */
export function limparTextoRico(valor: string | null | undefined): string {
  return htmlDosBlocos(lerTextoRico(valor));
}

export function htmlDosBlocos(blocos: BlocoDoTexto[]): string {
  return blocos.map(htmlDoBloco).join('');
}

function htmlDoBloco(bloco: BlocoDoTexto): string {
  switch (bloco.tipo) {
    case 'paragrafo':
      return `<p>${htmlDaLinha(bloco.filhos)}</p>`;
    case 'subtitulo':
      return `<h2>${htmlDaLinha(bloco.filhos)}</h2>`;
    case 'subtitulo-menor':
      return `<h3>${htmlDaLinha(bloco.filhos)}</h3>`;
    case 'citacao':
      return `<blockquote>${htmlDosBlocos(bloco.blocos)}</blockquote>`;
    case 'lista':
    case 'lista-numerada': {
      const tag = bloco.tipo === 'lista' ? 'ul' : 'ol';
      return `<${tag}>${bloco.itens.map((item) => `<li>${htmlDosBlocos(item)}</li>`).join('')}</${tag}>`;
    }
  }
}

function htmlDaLinha(nos: NoEmLinha[]): string {
  return nos.map(htmlDoNo).join('');
}

function htmlDoNo(no: NoEmLinha): string {
  switch (no.tipo) {
    case 'texto':
      return escapar(no.texto);
    case 'quebra':
      return '<br>';
    case 'negrito':
      return `<strong>${htmlDaLinha(no.filhos)}</strong>`;
    case 'italico':
      return `<em>${htmlDaLinha(no.filhos)}</em>`;
    case 'link':
      return `<a href="${escapar(no.href).replace(/"/g, '&quot;')}">${htmlDaLinha(no.filhos)}</a>`;
  }
}

function escapar(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// --- Texto simples -------------------------------------------------------------------

/** O texto sem formatação: parágrafos separados por linha em branco (limites, resumos, busca). */
export function textoSimples(valor: string | null | undefined): string {
  return textoDosBlocos(lerTextoRico(valor));
}

/** O primeiro parágrafo, sem formatação (ex.: o "Sobre" como resumo da abertura). */
export function primeiroParagrafo(valor: string | null | undefined): string {
  const blocos = lerTextoRico(valor);
  const paragrafo = blocos.find((bloco) => bloco.tipo === 'paragrafo') ?? blocos[0];
  return paragrafo ? textoDosBlocos([paragrafo]) : '';
}

export function textoDosBlocos(blocos: BlocoDoTexto[]): string {
  return blocos
    .map((bloco) => {
      if (bloco.tipo === 'citacao') return textoDosBlocos(bloco.blocos);
      if ('itens' in bloco) {
        return bloco.itens.map((item) => textoDosBlocos(item).replace(/\n\n/g, '\n')).join('\n');
      }
      return textoDaLinha(bloco.filhos);
    })
    .join('\n\n');
}

function textoDaLinha(nos: NoEmLinha[]): string {
  return nos.map((no) => (no.tipo === 'texto' ? no.texto : no.tipo === 'quebra' ? '\n' : textoDaLinha(no.filhos))).join('');
}
