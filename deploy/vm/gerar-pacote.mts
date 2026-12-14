/**
 * Monta o pacote do ambiente de teste na VM (deploy/vm/LEIA-ME.md): o código de agora,
 * inclusive o que ainda não foi commitado, um dump novo do banco local, os arquivos enviados
 * e o .env com as senhas.
 *
 *   npm run vm:pacote
 *   npm run vm:pacote -- --dominio <dominio>
 *   npm run vm:pacote -- --manter-dump
 *
 * Precisa do banco local no ar (`npm run db:local`) e do pg_dump 17 em .tmp/postgres-17.12
 * (backups/LEIA-ME.md). Com --manter-dump, não toca no banco e leva o dump do pacote
 * anterior: basta para atualizar o código, porque a VM só restaura o dump num banco novo.
 * O pacote tem dados pessoais e senhas: não compartilhe.
 */
import { execFileSync } from 'node:child_process';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const RAIZ = path.resolve(import.meta.dirname, '../..');
const VM = 'deploy/vm';
const DADOS = `${VM}/dados`;
const PACOTES = `${VM}/pacote`;
const BIN_PG = path.join(RAIZ, '.tmp/postgres-17.12/extraido/pgsql/bin');
const PORTA = process.env.PG_LOCAL_PORTA ?? '54329';
const BANCO = 'portal';
const SENHAS = [
  'POSTGRES_SENHA',
  'PORTAL_OWNER_SENHA',
  'PORTAL_APP_SENHA',
  'PORTAL_PLATAFORMA_SENHA',
  'PORTAL_VITRINE_SENHA',
];

function caminho(relativo: string): string {
  return path.join(RAIZ, relativo);
}

function executar(programa: string, argumentos: string[], env: NodeJS.ProcessEnv = {}): string {
  return execFileSync(programa, argumentos, {
    cwd: RAIZ,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 256 * 1024 * 1024,
  });
}

function binarioDoPostgres(nome: string): string {
  const arquivo = path.join(BIN_PG, process.platform === 'win32' ? `${nome}.exe` : nome);
  if (!existsSync(arquivo)) throw new Error(`${nome} não encontrado em ${BIN_PG} (veja backups/LEIA-ME.md).`);
  return arquivo;
}

/** O tar do Windows (bsdtar) quando existe; o do Git Bash leria "D:" como outro computador. */
function programaTar(): string {
  const doWindows = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  return process.platform === 'win32' && existsSync(doWindows) ? doWindows : 'tar';
}

/** Superusuário do banco local: PGPASSWORD ou a senha de desenvolvimento do postgres-local.ts. */
function acessoAoBancoLocal(): NodeJS.ProcessEnv {
  if (process.env.PGPASSWORD) return { PGPASSWORD: process.env.PGPASSWORD };
  const script = readFileSync(caminho('packages/db/scripts/postgres-local.ts'), 'utf8');
  const senha = /senhaSuperusuario:\s*'([^']+)'/.exec(script)?.[1];
  if (!senha) throw new Error('Senha do superusuário local não encontrada: defina PGPASSWORD.');
  return { PGPASSWORD: senha };
}

function conexao(): string[] {
  return ['-h', 'localhost', '-p', PORTA, '-U', 'postgres', '-d', BANCO];
}

/** O código que vai para a VM precisa ter exatamente as migrations que estão no banco. */
function conferirMigrations(env: NodeJS.ProcessEnv): number {
  const consulta =
    'SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL';
  const noBanco = executar(binarioDoPostgres('psql'), [...conexao(), '-At', '-c', consulta], env)
    .split(/\r?\n/)
    .filter(Boolean);
  const noCodigo = readdirSync(caminho('packages/db/prisma/migrations'), { withFileTypes: true })
    .filter((item) => item.isDirectory())
    .map((item) => item.name);
  const soNoCodigo = noCodigo.filter((nome) => !noBanco.includes(nome));
  const soNoBanco = noBanco.filter((nome) => !noCodigo.includes(nome));
  if (soNoCodigo.length || soNoBanco.length) {
    throw new Error(
      [
        'O banco local e o código têm migrations diferentes:',
        ...soNoCodigo.map((nome) => `  só no código: ${nome} (rode npm run db:migrate)`),
        ...soNoBanco.map((nome) => `  só no banco: ${nome}`),
      ].join('\n'),
    );
  }
  return noBanco.length;
}

function gerarDump(env: NodeJS.ProcessEnv): { bytes: number; tabelas: number } {
  mkdirSync(caminho(DADOS), { recursive: true });
  const destino = caminho(`${DADOS}/portal.dump`);
  const parcial = `${destino}.parcial`;
  executar(binarioDoPostgres('pg_dump'), [...conexao(), '-Fc', '-f', parcial], env);
  renameSync(parcial, destino);
  const indice = executar(binarioDoPostgres('pg_restore'), ['-l', destino]);
  const tabelas = indice.split(/\r?\n/).filter((linha) => linha.includes(' TABLE DATA ')).length;
  return { bytes: statSync(destino).size, tabelas };
}

function contarArquivos(pasta: string): number {
  return readdirSync(pasta, { recursive: true, withFileTypes: true }).filter((item) => item.isFile()).length;
}

/** Cópia de .arquivos (imagens e PDFs enviados, que não ficam no banco). */
function copiarArquivos(): number {
  const origem = caminho('.arquivos');
  const destino = caminho(`${DADOS}/arquivos`);
  rmSync(destino, { recursive: true, force: true });
  mkdirSync(destino, { recursive: true });
  if (!existsSync(origem)) return 0;
  cpSync(origem, destino, { recursive: true });
  return contarArquivos(destino);
}

function lerVariavel(conteudo: string, nome: string): string | undefined {
  const linha = conteudo.split(/\r?\n/).find((item) => item.startsWith(`${nome}=`));
  return linha
    ?.slice(nome.length + 1)
    .trim()
    .replace(/^(['"])(.*)\1$/, '$2');
}

function definirVariavel(conteudo: string, nome: string, valor: string): string {
  const linhas = conteudo.split(/\r?\n/);
  const indice = linhas.findIndex((item) => item.startsWith(`${nome}=`));
  if (indice >= 0) linhas[indice] = `${nome}=${valor}`;
  else linhas.push(`${nome}=${valor}`);
  return linhas.join('\n');
}

function normalizarDominio(texto: string): string {
  const dominio = texto
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominio)) throw new Error(`Domínio inválido: ${texto}`);
  return dominio;
}

/**
 * O .env da VM. Já existindo, fica como está (as senhas precisam bater com o volume do banco
 * já criado na VM); só o domínio muda, se vier --dominio.
 */
function prepararEnv(dominio: string | undefined): { criado: boolean; dominio: string; tunel: boolean } {
  const arquivo = caminho(`${VM}/.env`);
  const criado = !existsSync(arquivo);
  let conteudo = readFileSync(criado ? caminho(`${VM}/.env.example`) : arquivo, 'utf8');
  if (criado) {
    conteudo = conteudo.replace(/^# Copie para .env.*\n/m, '# Gerado por npm run vm:pacote.\n');
    for (const nome of SENHAS) conteudo = definirVariavel(conteudo, nome, randomBytes(24).toString('hex'));
    const doPainel = caminho('apps/painel/.env');
    const segredo = existsSync(doPainel) ? lerVariavel(readFileSync(doPainel, 'utf8'), 'BETTER_AUTH_SECRET') : '';
    if (!segredo) throw new Error('BETTER_AUTH_SECRET não encontrado em apps/painel/.env.');
    conteudo = definirVariavel(conteudo, 'BETTER_AUTH_SECRET', segredo);
  }
  // Par da chave de consulta na fila de avisos (a vitrine cifra, o painel abre). Não depende
  // do volume do banco: o .env que já existe ganha o par se ainda não tiver.
  if (!lerVariavel(conteudo, 'AVISOS_CHAVE_PRIVADA')) {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    conteudo = definirVariavel(conteudo, 'AVISOS_CHAVE_PUBLICA', publicKey.export({ type: 'spki', format: 'der' }).toString('base64'));
    conteudo = definirVariavel(conteudo, 'AVISOS_CHAVE_PRIVADA', privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'));
  }
  if (dominio) conteudo = definirVariavel(conteudo, 'DOMINIO', normalizarDominio(dominio));
  writeFileSync(arquivo, conteudo);
  return {
    criado,
    dominio: lerVariavel(conteudo, 'DOMINIO') ?? '',
    tunel: Boolean(lerVariavel(conteudo, 'CLOUDFLARE_TUNNEL_TOKEN')),
  };
}

/** Arquivos do Git (com o que ainda não foi commitado), sem os ignorados nem a pasta .claude. */
function arquivosDoCodigo(): string[] {
  const listados = executar('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0');
  return [...new Set(listados)].filter(
    (arquivo) =>
      arquivo &&
      !arquivo.startsWith('.claude/') &&
      existsSync(caminho(arquivo)) &&
      statSync(caminho(arquivo)).isFile(),
  );
}

function empacotar(arquivos: string[]): { relativo: string; bytes: number; sha256: string } {
  mkdirSync(caminho(PACOTES), { recursive: true });
  // Data e hora no nome: um pacote novo no mesmo dia não se confunde com o que já está na VM.
  const agora = new Date();
  const data = agora.toLocaleDateString('sv-SE');
  const hora = agora.toTimeString().slice(0, 5).replace(':', '');
  const relativo = `${PACOTES}/portal-vm-${data}-${hora}.tar.gz`;
  const lista = `${PACOTES}/lista-do-pacote.txt`;
  writeFileSync(caminho(lista), `${arquivos.join('\n')}\n`);
  try {
    // Caminhos relativos à raiz: na VM, o pacote se abre numa pasta que vira a raiz do repo.
    executar(programaTar(), ['-czf', relativo, '-T', lista]);
  } finally {
    rmSync(caminho(lista), { force: true });
  }
  const conteudo = readFileSync(caminho(relativo));
  return { relativo, bytes: conteudo.length, sha256: createHash('sha256').update(conteudo).digest('hex') };
}

function megabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

function principal(): void {
  const { values } = parseArgs({
    options: { dominio: { type: 'string' }, 'manter-dump': { type: 'boolean' } },
  });

  if (values['manter-dump']) {
    const anterior = caminho(`${DADOS}/portal.dump`);
    if (!existsSync(anterior)) throw new Error(`Sem dump anterior em ${DADOS}: gere um com o banco local no ar.`);
    const feitoEm = statSync(anterior).mtime.toLocaleString('pt-BR');
    console.log(`Dump mantido (de ${feitoEm}). Na VM, ele só entra num banco novo (docker compose down -v).`);
  } else {
    const env = acessoAoBancoLocal();
    const migrations = conferirMigrations(env);
    console.log(`Migrations: ${migrations}, iguais no banco e no código.`);
    const dump = gerarDump(env);
    console.log(`Dump: ${dump.tabelas} tabelas com dados (${megabytes(dump.bytes)}).`);
  }
  const enviados = copiarArquivos();
  console.log(`Arquivos enviados: ${enviados}.`);
  const ambiente = prepararEnv(values.dominio);
  console.log(`.env: ${ambiente.criado ? 'criado, com senhas novas' : 'mantido (mesmas senhas)'}.`);

  const codigo = arquivosDoCodigo();
  const pacote = empacotar([...codigo, `${VM}/.env`, DADOS]);
  console.log(`\nPacote: ${pacote.relativo} (${megabytes(pacote.bytes)}, ${codigo.length} arquivos de código)`);
  console.log(`SHA-256: ${pacote.sha256}`);
  const faltam = [!ambiente.dominio && 'DOMINIO', !ambiente.tunel && 'CLOUDFLARE_TUNNEL_TOKEN'].filter(Boolean);
  if (faltam.length) console.log(`Preencha na VM, em deploy/vm/.env: ${faltam.join(' e ')}.`);
  console.log('Tem dados pessoais e senhas: não compartilhe. Próximos passos em deploy/vm/LEIA-ME.md.');
}

try {
  principal();
} catch (erro) {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exitCode = 1;
}
