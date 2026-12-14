import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';

/**
 * Onde ficam os arquivos. Hoje, uma pasta (um volume compartilhado entre painel e
 * vitrine na VPS); depois, S3/R2, implementando esta mesma interface.
 * `caminho` é sempre relativo e com "/" (ex.: "orgao-x/2026/11/chave.jpg").
 */
export interface Armazenamento {
  salvar(caminho: string, dados: Uint8Array): Promise<void>;
  /** Conteúdo e tamanho, ou `null` se não existir. */
  abrir(caminho: string): Promise<{ conteudo: ReadableStream<Uint8Array>; bytes: number } | null>;
  excluir(caminho: string): Promise<void>;
}

export class CaminhoInvalido extends Error {
  constructor(caminho: string) {
    super(`Caminho de arquivo inválido: ${caminho}`);
    this.name = 'CaminhoInvalido';
  }
}

export class ArmazenamentoEmDisco implements Armazenamento {
  private readonly pasta: string;

  constructor(pasta: string) {
    this.pasta = path.resolve(pasta);
  }

  /**
   * Caminho absoluto, garantindo que não sai da pasta ("../", absoluto, letra de unidade, NUL).
   * Os caminhos gerados (`caminhoDoArquivo`) nunca têm ":", então ele é recusado nos dois
   * sistemas: no Linux, "C:/Windows" seria uma pasta comum, e no Windows, "a.txt:b" abre um
   * fluxo alternativo do NTFS.
   */
  private resolver(caminho: string): string {
    if (!caminho || caminho.includes('\0') || caminho.includes(':')) throw new CaminhoInvalido(caminho);
    const normalizado = path.posix.normalize(caminho.replace(/\\/g, '/'));
    if (normalizado.startsWith('/') || normalizado.startsWith('..') || path.isAbsolute(normalizado) || normalizado === '.') {
      throw new CaminhoInvalido(caminho);
    }
    const completo = path.resolve(this.pasta, normalizado);
    const relativo = path.relative(this.pasta, completo);
    if (relativo.startsWith('..') || path.isAbsolute(relativo)) throw new CaminhoInvalido(caminho);
    return completo;
  }

  async salvar(caminho: string, dados: Uint8Array): Promise<void> {
    const completo = this.resolver(caminho);
    await mkdir(path.dirname(completo), { recursive: true });
    await writeFile(completo, dados);
  }

  async abrir(caminho: string): Promise<{ conteudo: ReadableStream<Uint8Array>; bytes: number } | null> {
    const completo = this.resolver(caminho);
    const info = await stat(completo).catch((erro: NodeJS.ErrnoException) => {
      if (erro.code === 'ENOENT') return null;
      throw erro;
    });
    if (!info?.isFile()) return null;
    return { conteudo: Readable.toWeb(createReadStream(completo)) as ReadableStream<Uint8Array>, bytes: info.size };
  }

  async excluir(caminho: string): Promise<void> {
    await rm(this.resolver(caminho), { force: true });
  }
}

let unico: Armazenamento | null = null;

/**
 * Armazenamento configurado em `ARQUIVOS_DIR`: absoluto em produção (volume da VPS);
 * relativo à pasta do app em desenvolvimento (ex.: "../../.arquivos").
 */
export function obterArmazenamento(): Armazenamento {
  if (unico) return unico;
  const pasta = process.env.ARQUIVOS_DIR?.trim();
  if (!pasta) throw new Error('ARQUIVOS_DIR não definida. Veja o .env.example do app.');
  // `turbopackIgnore`: caminho resolvido em tempo de execução; sem isso o build rastreia o projeto inteiro.
  unico = new ArmazenamentoEmDisco(path.isAbsolute(pasta) ? pasta : path.resolve(/* turbopackIgnore: true */ process.cwd(), pasta));
  return unico;
}
