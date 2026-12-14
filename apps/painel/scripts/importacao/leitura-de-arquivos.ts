/**
 * Texto de arquivos baixados dos sites antigos (Word .docx e PDF), para achar o que a listagem
 * não mostra, como a data de uma lei ou as datas do calendário de sessões. O .docx é lido sem
 * dependência (é um zip com XML); o PDF usa o `pdfjs-dist` se ele estiver instalado ou no
 * caminho da variável PDFJS_DIST (o `pdf.mjs` do build legacy) e, sem ele, fica sem texto.
 */
import { pathToFileURL } from 'node:url';
import { inflateRawSync } from 'node:zlib';

/** Maior XML descompactado aceito (contra zip bomb). */
const MAIOR_DESCOMPACTADO = 20 * 1024 * 1024;

/** Um arquivo de dentro de um zip, pelo diretório central, sem descompactar o resto. */
export function arquivoDoZip(zip: Buffer, nome: string): Buffer | null {
  let fimDoDiretorio = -1;
  for (let posicao = zip.length - 22; posicao >= Math.max(0, zip.length - 65_557); posicao--) {
    if (zip.readUInt32LE(posicao) === 0x06054b50) {
      fimDoDiretorio = posicao;
      break;
    }
  }
  if (fimDoDiretorio < 0) return null;
  const total = zip.readUInt16LE(fimDoDiretorio + 10);
  let posicao = zip.readUInt32LE(fimDoDiretorio + 16);
  for (let indice = 0; indice < total && posicao + 46 <= zip.length; indice++) {
    if (zip.readUInt32LE(posicao) !== 0x02014b50) return null;
    const metodo = zip.readUInt16LE(posicao + 10);
    const comprimido = zip.readUInt32LE(posicao + 20);
    const tamanhoDoNome = zip.readUInt16LE(posicao + 28);
    const tamanhoDoExtra = zip.readUInt16LE(posicao + 30);
    const tamanhoDoComentario = zip.readUInt16LE(posicao + 32);
    const cabecalhoLocal = zip.readUInt32LE(posicao + 42);
    if (zip.toString('utf8', posicao + 46, posicao + 46 + tamanhoDoNome) === nome && cabecalhoLocal + 30 <= zip.length) {
      const inicio = cabecalhoLocal + 30 + zip.readUInt16LE(cabecalhoLocal + 26) + zip.readUInt16LE(cabecalhoLocal + 28);
      const dados = zip.subarray(inicio, inicio + comprimido);
      try {
        if (metodo === 0) return Buffer.from(dados);
        if (metodo === 8) return inflateRawSync(dados, { maxOutputLength: MAIOR_DESCOMPACTADO });
      } catch {
        return null;
      }
      return null;
    }
    posicao += 46 + tamanhoDoNome + tamanhoDoExtra + tamanhoDoComentario;
  }
  return null;
}

function entidadesDoXml(texto: string): string {
  return texto
    .replace(/&#x([0-9a-f]+);/gi, (_, hexa: string) => String.fromCodePoint(Number.parseInt(hexa, 16)))
    .replace(/&#(\d+);/g, (_, numero: string) => String.fromCodePoint(Number(numero)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/** Texto de um .docx: um parágrafo por linha, células de tabela separadas por " | ". */
export function textoDoDocx(arquivo: Buffer): string | null {
  const xml = arquivoDoZip(arquivo, 'word/document.xml');
  if (!xml) return null;
  const texto = xml
    .toString('utf8')
    .replace(/<w:tab\/>/g, ' ')
    .replace(/<w:br\/>/g, '\n')
    .replace(/<\/w:tc>/g, ' | ')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '');
  return entidadesDoXml(texto)
    .split('\n')
    .map((linha) => linha.replace(/[ \t ]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

interface DocumentoDoPdfjs {
  numPages: number;
  getPage(numero: number): Promise<{ getTextContent(): Promise<{ items: unknown[] }> }>;
  destroy(): Promise<void>;
}

interface Pdfjs {
  getDocument(opcoes: Record<string, unknown>): { promise: Promise<DocumentoDoPdfjs> };
}

let pdfjs: Promise<Pdfjs | null> | null = null;

/** O pdfjs-dist instalado ou o do caminho em PDFJS_DIST; nenhum dos dois, `null`. */
function carregarPdfjs(): Promise<Pdfjs | null> {
  pdfjs ??= (async () => {
    const caminhos = ['pdfjs-dist/legacy/build/pdf.mjs', ...(process.env.PDFJS_DIST ? [pathToFileURL(process.env.PDFJS_DIST).href] : [])];
    for (const caminho of caminhos) {
      try {
        return (await import(caminho)) as Pdfjs;
      } catch {
        // tenta o próximo
      }
    }
    return null;
  })();
  return pdfjs;
}

export async function leitorDePdfDisponivel(): Promise<boolean> {
  return (await carregarPdfjs()) !== null;
}

/** Texto das primeiras páginas de um PDF (o PDF digitalizado, só imagem, volta quase vazio). */
export async function textoDoPdf(arquivo: Buffer, paginas = 2): Promise<string | null> {
  const biblioteca = await carregarPdfjs();
  if (!biblioteca) return null;
  try {
    const documento = await biblioteca.getDocument({
      data: new Uint8Array(arquivo),
      disableFontFace: true,
      useSystemFonts: false,
      isEvalSupported: false,
      verbosity: 0,
    }).promise;
    const partes: string[] = [];
    for (let numero = 1; numero <= Math.min(paginas, documento.numPages); numero++) {
      const conteudo = await (await documento.getPage(numero)).getTextContent();
      partes.push(conteudo.items.map((item) => (item && typeof item === 'object' && 'str' in item ? String(item.str) : '')).join(' '));
    }
    await documento.destroy();
    return partes.join('\n');
  } catch {
    return null;
  }
}

/** Texto de um arquivo pelo conteúdo (não pelo nome nem pelo tipo que o servidor diz). */
export async function textoDoArquivo(dados: Buffer): Promise<{ tipo: 'docx' | 'pdf' | 'outro'; texto: string | null }> {
  if (dados.subarray(0, 4).toString('latin1') === 'PK\u0003\u0004') return { tipo: 'docx', texto: textoDoDocx(dados) };
  if (dados.subarray(0, 5).toString('latin1') === '%PDF-') return { tipo: 'pdf', texto: await textoDoPdf(dados) };
  return { tipo: 'outro', texto: null };
}
