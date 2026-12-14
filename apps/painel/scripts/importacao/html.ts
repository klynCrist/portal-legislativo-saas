/**
 * Leitura de HTML comum às fontes do importador (Plone, Joomla): o conteúdo de um elemento
 * pelo id, os links de um trecho e as redes sociais oficiais.
 */
import { REDES_OFICIAIS, type RedeOficial, type RedesDoOrgao } from '@portal/db';
import { emHttps, textoPuro } from './textos';

/** Redes oficiais nos links do site (cabeçalho e rodapé), sem os botões de compartilhar. */
export function redesDaPagina(html: string): RedesDoOrgao {
  const redes: RedesDoOrgao = {};
  for (const marca of html.matchAll(/href="(https?:\/\/(?:www\.)?(facebook|instagram|youtube|twitter|x)\.com\/[^"?#]+)"/gi)) {
    const endereco = (marca[1] ?? '').replace(/^http:/i, 'https:');
    const nome = (marca[2] ?? '').toLowerCase();
    const rede = (nome === 'twitter' ? 'x' : nome) as RedeOficial;
    if (!REDES_OFICIAIS.includes(rede) || redes[rede]) continue;
    if (/\/(intent|sharer|share|embed|watch|plugins)\b/i.test(endereco)) continue;
    if (rede === 'youtube' && !/\/(channel|c|user)\/|\/@/.test(endereco)) continue;
    redes[rede] = endereco;
  }
  return redes;
}

/**
 * Conteúdo interno do elemento com aquele id, acompanhando as `<div>` aninhadas. Com
 * `comSufixo`, aceita também o id seguido de um código (o Plone faz isso em pastas com texto:
 * `parent-fieldname-text-71237bbd...`).
 */
export function conteudoDoElemento(html: string, id: string, comSufixo = false): string {
  return conteudoDoBloco(html, new RegExp(`<div[^>]*\\bid="${id}${comSufixo ? '(?:-[\\w]+)?' : ''}"[^>]*>`));
}

/** Conteúdo interno da primeira `<div>` com aquela classe (ex.: "itemFullText", no K2). */
export function conteudoDaClasse(html: string, classe: string): string {
  return conteudoDoBloco(html, new RegExp(`<div[^>]*\\bclass="(?:[^"]*\\s)?${classe}(?:\\s[^"]*)?"[^>]*>`));
}

/** Conteúdo interno da `<div>` aberta pela marca, acompanhando as `<div>` aninhadas. */
export function conteudoDoBloco(html: string, marcaDeAbertura: RegExp): string {
  const abertura = marcaDeAbertura.exec(html);
  if (!abertura) return '';
  const inicio = abertura.index + abertura[0].length;
  const resto = html.slice(inicio);
  let profundidade = 1;
  for (const marca of resto.matchAll(/<\/?div\b[^>]*>/gi)) {
    profundidade += marca[0].startsWith('</') ? -1 : 1;
    if (profundidade === 0) return resto.slice(0, marca.index);
  }
  return resto;
}

export interface LinkDoCorpo {
  url: string;
  texto: string;
}

/** Links do corpo de uma página (sem âncoras, e-mails e botões de compartilhar). */
export function linksDoCorpo(corpo: string): LinkDoCorpo[] {
  return [...corpo.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].flatMap((marca) => {
    const url = (marca[1] ?? '').replace(/&amp;/g, '&');
    if (!/^https?:\/\//i.test(url) || /twitter\.com\/intent|facebook\.com\/sharer|\/author\//.test(url)) return [];
    return [{ url: emHttps(url), texto: textoPuro(marca[2] ?? '') }];
  });
}
