import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { apagarEmailsEmDisco } from './retencao';

// Pasta temporária dentro do projeto (disco D), não no TEMP do sistema.
const temporarios = resolve(import.meta.dirname, '../../../../.tmp');
mkdirSync(temporarios, { recursive: true });
const pasta = mkdtempSync(join(temporarios, 'emails-teste-'));
afterAll(() => rmSync(pasta, { recursive: true, force: true }));

const DIA = 24 * 60 * 60 * 1000;

function arquivo(nome: string, diasAtras: number) {
  const caminho = join(pasta, nome);
  writeFileSync(caminho, 'Chave de consulta: xyz');
  const quando = new Date(Date.now() - diasAtras * DIA);
  utimesSync(caminho, quando, quando);
}

describe('e-mails gravados em disco (sem SMTP)', () => {
  it('apaga os .eml mais antigos que o limite e deixa o resto', async () => {
    arquivo('antigo.eml', 10);
    arquivo('recente.eml', 1);
    arquivo('outro-arquivo.txt', 30);
    expect(await apagarEmailsEmDisco(pasta, new Date(Date.now() - 7 * DIA))).toBe(1);
    expect(readdirSync(pasta).sort()).toEqual(['outro-arquivo.txt', 'recente.eml']);
  });

  it('sem a pasta configurada, ou com a pasta inexistente, não faz nada', async () => {
    expect(await apagarEmailsEmDisco(undefined, new Date())).toBe(0);
    expect(await apagarEmailsEmDisco(join(pasta, 'nao-existe'), new Date())).toBe(0);
  });
});
