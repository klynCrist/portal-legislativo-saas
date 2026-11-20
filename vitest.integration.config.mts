import { defineConfig } from 'vitest/config';
import { URLS_TESTE } from './packages/db/tests/ambiente.ts';

/**
 * Testes de integração: PostgreSQL real e descartável (embedded-postgres),
 * criado pelo global setup. Não precisa de Docker nem de banco instalado.
 */
export default defineConfig({
  test: {
    include: ['apps/**/*.integration.test.ts', 'packages/**/*.integration.test.ts'],
    exclude: ['**/node_modules/**', '**/.next/**'],
    globalSetup: ['packages/db/tests/global-setup.ts'],
    env: {
      DATABASE_URL: URLS_TESTE.app,
      DATABASE_URL_PLATAFORMA: URLS_TESTE.plataforma,
      DATABASE_URL_OWNER: URLS_TESTE.owner,
      BETTER_AUTH_SECRET: 'segredo-so-para-os-testes-de-integracao-000',
      BETTER_AUTH_URL: 'http://localhost:3000',
    },
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 180_000,
  },
});
