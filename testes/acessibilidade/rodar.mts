/**
 * Testes de acessibilidade da vitrine (Fase 6d). Sobe um PostgreSQL descartável (em
 * `.tmp/`), cria os papéis, aplica as migrations e o seed (as Câmaras de teste, com
 * conteúdo) e roda o Playwright, que sobe a vitrine já construída (`npm run build`) e
 * confere cada página com o axe. Uso: `npm run test:acessibilidade` (argumentos vão para
 * o Playwright).
 */
import { execSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { criarPostgresEmbutido } from '../../packages/db/scripts/embutido';
import { criarPapeis } from '../../packages/db/src/papeis';

const RAIZ = resolve(import.meta.dirname, '../..');
const PACOTE_DO_BANCO = resolve(RAIZ, 'packages/db');
const PORTA = 54369;
const BANCO = 'portal_acessibilidade';
const SENHAS = { owner: 'a11y_owner', app: 'a11y_app', plataforma: 'a11y_plataforma', vitrine: 'a11y_vitrine' };
const url = (usuario: string, senha: string) => `postgresql://${usuario}:${senha}@localhost:${PORTA}/${BANCO}`;

mkdirSync(resolve(RAIZ, '.tmp'), { recursive: true });
const pasta = mkdtempSync(join(RAIZ, '.tmp', 'pg-a11y-'));
const pg = criarPostgresEmbutido({ pasta, porta: PORTA, senhaSuperusuario: 'a11y_superuser', persistente: false, silencioso: true });

let codigo = 1;
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase(BANCO);
  const cliente = pg.getPgClient(BANCO);
  await cliente.connect();
  await criarPapeis(cliente, BANCO, SENHAS);
  await cliente.end();

  const ambiente = {
    ...process.env,
    DATABASE_URL_OWNER: url('portal_owner', SENHAS.owner),
    DATABASE_URL_PLATAFORMA: url('portal_plataforma', SENHAS.plataforma),
    DATABASE_URL: url('portal_app', SENHAS.app),
    // Também a Câmara com o contrato bloqueado (Fase 7a), para conferir o portal indisponível.
    SEED_ORGAO_BLOQUEADO: 'sim',
  };
  execSync('npx prisma migrate deploy', { cwd: PACOTE_DO_BANCO, env: ambiente, stdio: 'pipe' });
  execSync('npx tsx prisma/seed.ts', { cwd: PACOTE_DO_BANCO, env: ambiente, stdio: 'pipe' });

  // O Node chama a CLI do Playwright direto: sem shell, os argumentos passam como vieram.
  const cli = resolve(RAIZ, 'node_modules/@playwright/test/cli.js');
  const playwright = spawnSync(process.execPath, [cli, 'test', ...process.argv.slice(2)], {
    cwd: RAIZ,
    stdio: 'inherit',
    env: { ...process.env, A11Y_DATABASE_URL: url('portal_vitrine', SENHAS.vitrine) },
  });
  codigo = playwright.status ?? 1;
} finally {
  await pg.stop();
  rmSync(pasta, { recursive: true, force: true });
}
// Sem process.exit: o banco já parou, e o processo termina sozinho com este código.
process.exitCode = codigo;
