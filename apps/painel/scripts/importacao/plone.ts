/**
 * Leitura do Portal Modelo do Interlegis (Plone 4): listagens de pasta, navegação lateral e
 * páginas (notícia, documento, pasta com texto).
 */
import { conteudoDoElemento } from './html';
import { buscarPagina, type PaginaBaixada } from './rede';
import { dataHoraDoPlone, emHttps, textoPuro } from './textos';

export interface ItemDaPasta {
  /** Endereço do item (do arquivo em si, sem o "/view" da listagem). */
  url: string;
  /** Último trecho do endereço (o id do item no Plone). */
  id: string;
  titulo: string;
  descricao: string;
  /** Arquivo (PDF, imagem...): a listagem aponta para ".../view". */
  ehArquivo: boolean;
}

function decodificado(trecho: string): string {
  try {
    return decodeURIComponent(trecho);
  } catch {
    return trecho;
  }
}

/** Itens da visão de resumo de uma pasta do Plone (`tileItem`). */
export function itensDaPasta(html: string): ItemDaPasta[] {
  return html
    .split('<div class="tileItem')
    .slice(1)
    .flatMap((bloco) => {
      const endereco = /class="tileHeadline">\s*<a href="([^"]+)"/.exec(bloco)?.[1];
      if (!endereco) return [];
      const ehArquivo = endereco.endsWith('/view');
      const url = emHttps(ehArquivo ? endereco.slice(0, -'/view'.length) : endereco);
      return [
        {
          url,
          id: decodificado(url.split('/').pop() ?? ''),
          titulo: textoPuro(/class="summary url">([\s\S]*?)<\/a>/.exec(bloco)?.[1] ?? ''),
          descricao: textoPuro(/<span class="description">([\s\S]*?)<\/span>/.exec(bloco)?.[1] ?? ''),
          ehArquivo,
        },
      ];
    });
}

/** Próxima página da listagem (pastas grandes vêm em lotes, com "Próximos"). */
export function proximaPaginaDaPasta(html: string): string | null {
  const endereco = /<span class="next">\s*<a href="([^"]+)"/.exec(html)?.[1];
  return endereco ? emHttps(endereco.replace(/&amp;/g, '&')) : null;
}

/** Todos os itens de uma pasta, seguindo os lotes. */
export async function listarPasta(url: string): Promise<ItemDaPasta[]> {
  const itens: ItemDaPasta[] = [];
  let endereco: string | null = url;
  for (let lote = 0; endereco && lote < 50; lote++) {
    const { html }: PaginaBaixada = await buscarPagina(endereco);
    itens.push(...itensDaPasta(html));
    endereco = proximaPaginaDaPasta(html);
  }
  return itens;
}

/** Tipo de conteúdo de cada item na navegação lateral (ex.: "news-item", "document", "folder", "file"). */
export function tiposNaNavegacao(html: string): Map<string, string> {
  const tipos = new Map<string, string>();
  for (const marca of html.matchAll(/<a href="([^"]+)" class="state-[\w-]+[^"]*?contenttype-([\w-]+)"/g)) {
    if (marca[1] && marca[2]) tipos.set(emHttps(marca[1]), marca[2]);
  }
  return tipos;
}

export interface PaginaDoPortal {
  titulo: string;
  descricao: string;
  /** "AAAA-MM-DDTHH:MM", no horário local do site. */
  publicadoEm: string | null;
  modificadoEm: string | null;
  /** HTML do corpo (`parent-fieldname-text`). */
  corpo: string;
  /** Notícia com imagem: o original fica em `{url}/image`. */
  temImagem: boolean;
  legenda: string | null;
  /** Endereço de fora mostrado numa "janela" (iframe) do Portal Modelo. */
  janela: string | null;
}

function dataDaLinha(html: string, classe: string): string | null {
  const posicao = html.indexOf(`class="${classe}"`);
  return posicao < 0 ? null : dataHoraDoPlone(html.slice(posicao, posicao + 300).replace(/<[^>]+>/g, ' '));
}

export function lerPagina(html: string): PaginaDoPortal {
  const miolo = conteudoDoElemento(html, 'content') || html;
  const legenda = textoPuro(/id="parent-fieldname-imageCaption"[^>]*>([\s\S]*?)</.exec(miolo)?.[1] ?? '');
  const janela = /<iframe[^>]+src="(https?:\/\/[^"]+)"/i.exec(miolo)?.[1] ?? null;
  return {
    titulo: textoPuro(/<h1[^>]*id="parent-fieldname-title"[^>]*>([\s\S]*?)<\/h1>/.exec(miolo)?.[1] ?? ''),
    descricao: textoPuro(/<div[^>]*id="parent-fieldname-description"[^>]*>([\s\S]*?)<\/div>/.exec(miolo)?.[1] ?? ''),
    publicadoEm: dataDaLinha(miolo, 'documentPublished'),
    modificadoEm: dataDaLinha(miolo, 'documentModified'),
    corpo: conteudoDoElemento(miolo, 'parent-fieldname-text', true).trim(),
    temImagem: /id="parent-fieldname-image"/.test(miolo),
    legenda: legenda || null,
    janela: janela ? emHttps(janela.replace(/&amp;/g, '&')) : null,
  };
}
