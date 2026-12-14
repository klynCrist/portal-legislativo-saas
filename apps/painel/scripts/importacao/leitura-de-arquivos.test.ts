import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { arquivoDoZip, textoDoArquivo, textoDoDocx } from './leitura-de-arquivos';

/** Zip mínimo (cabeçalho local, diretório central e fim) com os arquivos dados. */
function zip(arquivos: { nome: string; conteudo: string; comprimir: boolean }[]): Buffer {
  const locais: Buffer[] = [];
  const centrais: Buffer[] = [];
  let posicao = 0;
  for (const arquivo of arquivos) {
    const nome = Buffer.from(arquivo.nome, 'utf8');
    const original = Buffer.from(arquivo.conteudo, 'utf8');
    const dados = arquivo.comprimir ? deflateRawSync(original) : original;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(arquivo.comprimir ? 8 : 0, 8);
    local.writeUInt32LE(dados.length, 18);
    local.writeUInt32LE(original.length, 22);
    local.writeUInt16LE(nome.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(arquivo.comprimir ? 8 : 0, 10);
    central.writeUInt32LE(dados.length, 20);
    central.writeUInt32LE(original.length, 24);
    central.writeUInt16LE(nome.length, 28);
    central.writeUInt32LE(posicao, 42);
    locais.push(local, nome, dados);
    centrais.push(central, nome);
    posicao += 30 + nome.length + dados.length;
  }
  const diretorio = Buffer.concat(centrais);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(arquivos.length, 8);
  fim.writeUInt16LE(arquivos.length, 10);
  fim.writeUInt32LE(diretorio.length, 12);
  fim.writeUInt32LE(posicao, 16);
  return Buffer.concat([...locais, diretorio, fim]);
}

const DOCUMENTO =
  '<w:document><w:body><w:p><w:r><w:t>LEI Nº 778, DE 22 DE MAIO DE 2026</w:t></w:r></w:p>' +
  '<w:tbl><w:tr><w:tc><w:p><w:t>MARÇO</w:t></w:p></w:tc><w:tc><w:p><w:t>06/03/2026</w:t></w:p></w:tc></w:tr></w:tbl>' +
  '<w:p><w:r><w:t xml:space="preserve">Fundo &amp; Idoso</w:t></w:r></w:p></w:body></w:document>';

describe('leitura de .docx', () => {
  it('acha o arquivo dentro do zip, comprimido ou não', () => {
    const arquivo = zip([
      { nome: '[Content_Types].xml', conteudo: '<Types/>', comprimir: false },
      { nome: 'word/document.xml', conteudo: DOCUMENTO, comprimir: true },
    ]);
    expect(arquivoDoZip(arquivo, 'word/document.xml')?.toString('utf8')).toBe(DOCUMENTO);
    expect(arquivoDoZip(arquivo, '[Content_Types].xml')?.toString('utf8')).toBe('<Types/>');
    expect(arquivoDoZip(arquivo, 'nao-existe.xml')).toBeNull();
    expect(arquivoDoZip(Buffer.from('não é zip'), 'word/document.xml')).toBeNull();
  });

  it('tira o texto: um parágrafo por linha, células separadas e entidades resolvidas', () => {
    const arquivo = zip([{ nome: 'word/document.xml', conteudo: DOCUMENTO, comprimir: true }]);
    expect(textoDoDocx(arquivo)).toBe('LEI Nº 778, DE 22 DE MAIO DE 2026\nMARÇO\n| 06/03/2026\n| Fundo & Idoso');
  });

  it('reconhece o tipo pelo conteúdo', async () => {
    const arquivo = zip([{ nome: 'word/document.xml', conteudo: DOCUMENTO, comprimir: false }]);
    expect((await textoDoArquivo(arquivo)).tipo).toBe('docx');
    expect(await textoDoArquivo(Buffer.from('texto qualquer'))).toEqual({ tipo: 'outro', texto: null });
  });
});
