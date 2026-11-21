/**
 * Validação real e preparo do arquivo antes de guardar. Só o painel importa este
 * módulo (`@portal/arquivos/imagens`): a vitrine nunca carrega o sharp.
 */
import sharp from 'sharp';
import { detectarTipo, LIMITE_DE_DOCUMENTO, LIMITE_DE_IMAGEM, TIPOS_ACEITOS, type TipoDeArquivo } from './tipos';

/** Lado maior do original guardado, em px. */
export const LADO_MAXIMO = 2400;
/** Larguras das versões reduzidas (WebP) para o `srcset`; só as menores que o original. */
export const LARGURAS_DAS_VARIANTES = [480, 960, 1600] as const;
/** Contra "bombas de descompressão" (arquivo pequeno que vira uma imagem gigante na memória). */
const PIXELS_MAXIMOS = 60_000_000;

export class ArquivoRecusado extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ArquivoRecusado';
  }
}

export interface ArquivoProcessado {
  tipo: TipoDeArquivo;
  extensao: string;
  dados: Buffer;
  largura: number | null;
  altura: number | null;
  variantes: { largura: number; dados: Buffer }[];
}

/** `imagem`: só JPG, PNG e WebP; `documento`: só PDF; `qualquer`: os dois. */
export type OQueAceitar = 'imagem' | 'documento' | 'qualquer';

/**
 * Imagens são recodificadas: sai sem metadados (inclusive a localização de GPS das
 * fotos de celular, dado pessoal pela LGPD), na orientação certa e com no máximo
 * 2400 px, mais as versões reduzidas. PDF passa como veio, depois de conferir a assinatura.
 */
export async function processarArquivo(dados: Buffer, aceitar: OQueAceitar): Promise<ArquivoProcessado> {
  const tipo = detectarTipo(dados);
  const formatos = aceitar === 'imagem' ? 'JPG, PNG ou WebP' : aceitar === 'documento' ? 'PDF' : 'JPG, PNG, WebP ou PDF';
  if (!tipo) throw new ArquivoRecusado(`Formato não aceito. Envie ${formatos}.`);
  const { imagem, extensao } = TIPOS_ACEITOS[tipo];
  if ((aceitar === 'imagem' && !imagem) || (aceitar === 'documento' && imagem)) {
    throw new ArquivoRecusado(`Formato não aceito aqui. Envie ${formatos}.`);
  }

  if (!imagem) {
    if (dados.length > LIMITE_DE_DOCUMENTO) throw new ArquivoRecusado('O arquivo passa de 20 MB.');
    return { tipo, extensao, dados, largura: null, altura: null, variantes: [] };
  }

  if (dados.length > LIMITE_DE_IMAGEM) throw new ArquivoRecusado('A imagem passa de 10 MB.');
  const abrir = () => sharp(dados, { failOn: 'error', limitInputPixels: PIXELS_MAXIMOS }).rotate();

  try {
    const reduzida = abrir().resize({ width: LADO_MAXIMO, height: LADO_MAXIMO, fit: 'inside', withoutEnlargement: true });
    const codificada =
      tipo === 'image/png'
        ? reduzida.png({ compressionLevel: 9 })
        : tipo === 'image/webp'
          ? reduzida.webp({ quality: 82 })
          : reduzida.jpeg({ quality: 82, mozjpeg: true });
    const principal = await codificada.toBuffer({ resolveWithObject: true });

    const variantes: ArquivoProcessado['variantes'] = [];
    for (const largura of LARGURAS_DAS_VARIANTES) {
      if (largura >= principal.info.width) break;
      variantes.push({ largura, dados: await abrir().resize({ width: largura }).webp({ quality: 78 }).toBuffer() });
    }

    return { tipo, extensao, dados: principal.data, largura: principal.info.width, altura: principal.info.height, variantes };
  } catch (erro) {
    if (erro instanceof ArquivoRecusado) throw erro;
    throw new ArquivoRecusado('A imagem está corrompida ou não pôde ser lida. Tente salvar de novo em JPG ou PNG.');
  }
}
