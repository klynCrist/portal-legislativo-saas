import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { ArmazenamentoEmDisco, CaminhoInvalido } from './armazenamento';

// Pasta temporária dentro do projeto (disco D), não no TEMP do sistema.
const temporarios = resolve(import.meta.dirname, '../../../.tmp');
mkdirSync(temporarios, { recursive: true });
const pasta = mkdtempSync(join(temporarios, 'arquivos-teste-'));
const armazenamento = new ArmazenamentoEmDisco(pasta);

afterAll(() => rmSync(pasta, { recursive: true, force: true }));

async function lerTudo(conteudo: ReadableStream<Uint8Array>): Promise<string> {
  return new Response(conteudo).text();
}

describe('armazenamento em disco', () => {
  it('salva, abre e exclui', async () => {
    await armazenamento.salvar('orgao/2026/11/a.txt', new TextEncoder().encode('olá'));
    const aberto = await armazenamento.abrir('orgao/2026/11/a.txt');
    expect(aberto?.bytes).toBe(4);
    expect(aberto && (await lerTudo(aberto.conteudo))).toBe('olá');

    await armazenamento.excluir('orgao/2026/11/a.txt');
    expect(await armazenamento.abrir('orgao/2026/11/a.txt')).toBeNull();
    await expect(armazenamento.excluir('orgao/2026/11/a.txt')).resolves.toBeUndefined();
  });

  // Vale igual no Windows e no Linux (o CI roda no Linux, onde "C:/Windows" seria uma pasta comum).
  it('não sai da pasta, nem com ../, caminho absoluto, letra de unidade, fluxo do NTFS ou NUL', async () => {
    const caminhos = ['../fora.txt', 'orgao/../../fora.txt', '/etc/passwd', 'C:\\Windows\\win.ini', 'c:/fora.txt', 'orgao/a.txt:oculto', 'a\0b', '', '.'];
    for (const caminho of caminhos) {
      await expect(armazenamento.abrir(caminho)).rejects.toBeInstanceOf(CaminhoInvalido);
      await expect(armazenamento.salvar(caminho, new Uint8Array())).rejects.toBeInstanceOf(CaminhoInvalido);
    }
  });
});
