import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { criarPostgresEmbutido } from '../scripts/embutido';
import { criarPapeis } from '../src/papeis';
import { BANCO_TESTE, PORTA_TESTE, SENHAS_TESTE, URLS_TESTE } from './ambiente';

const PACOTE = resolve(import.meta.dirname, '..');

/** Sobe um PostgreSQL descartável (em `.tmp/`, no disco do projeto), cria os papéis e aplica as migrations. */
export default async function prepararBanco() {
  const temporarios = resolve(PACOTE, '../../.tmp');
  mkdirSync(temporarios, { recursive: true });
  const pasta = mkdtempSync(join(temporarios, 'pg-teste-'));

  const pg = criarPostgresEmbutido({
    pasta,
    porta: PORTA_TESTE,
    senhaSuperusuario: 'teste_superuser',
    persistente: false,
    silencioso: true,
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase(BANCO_TESTE);

  const cliente = pg.getPgClient(BANCO_TESTE);
  await cliente.connect();
  await criarPapeis(cliente, BANCO_TESTE, SENHAS_TESTE);
  await cliente.end();

  execSync('npx prisma migrate deploy', {
    cwd: PACOTE,
    env: { ...process.env, DATABASE_URL_OWNER: URLS_TESTE.owner },
    stdio: 'pipe',
  });

  return async () => {
    await pg.stop();
    rmSync(pasta, { recursive: true, force: true });
  };
}
