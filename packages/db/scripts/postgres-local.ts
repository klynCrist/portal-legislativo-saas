/**
 * PostgreSQL de desenvolvimento, sem Docker nem instalação no sistema: binários
 * do pacote `embedded-postgres`, dados em `packages/db/.postgres` (disco do
 * projeto). Deixe rodando num terminal; Ctrl+C desliga.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { criarPapeis } from '../src/papeis';
import { criarPostgresEmbutido } from './embutido';

const PORTA = Number(process.env.PG_LOCAL_PORTA ?? 54329);
const PASTA = resolve(import.meta.dirname, '../.postgres');
const BANCO = 'portal';

const pg = criarPostgresEmbutido({
  pasta: PASTA,
  porta: PORTA,
  senhaSuperusuario: 'dev_superuser',
  persistente: true,
});

const primeiraVez = !existsSync(resolve(PASTA, 'PG_VERSION'));
if (primeiraVez) await pg.initialise();
await pg.start();

if (primeiraVez) await pg.createDatabase(BANCO);

// A cada partida (não só na primeira): um papel novo aparece sem recriar o banco.
const cliente = pg.getPgClient(BANCO);
await cliente.connect();
await criarPapeis(
  cliente,
  BANCO,
  { owner: 'dev_owner', app: 'dev_app', plataforma: 'dev_plataforma', vitrine: 'dev_vitrine' },
  { permitirCriarBanco: true },
);
await cliente.end();

console.log(`PostgreSQL local na porta ${PORTA} (banco "${BANCO}"). Ctrl+C para desligar.`);
if (primeiraVez) {
  console.log('Banco criado agora: rode `npm run db:migrate` e `npm run db:seed`.');
}

async function desligar() {
  await pg.stop();
  process.exit(0);
}
process.on('SIGINT', desligar);
process.on('SIGTERM', desligar);
setInterval(() => {}, 1 << 30);
