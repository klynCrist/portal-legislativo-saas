import { defineConfig, devices } from '@playwright/test';

/**
 * Testes de acessibilidade da vitrine (Fase 6d). Rode por `npm run test:acessibilidade`,
 * que sobe o banco com o seed antes e passa o endereço dele em `A11Y_DATABASE_URL`.
 */
const PORTA = 3101;

export default defineConfig({
  testDir: 'testes/acessibilidade',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    // `*.localhost` aponta para a máquina no Chromium: o host escolhe o órgão, como em produção.
    baseURL: `http://camara-teste.localhost:${PORTA}`,
    // O aviso de cookies entra com transição: com o movimento reduzido (que o CSS respeita),
    // o axe confere as cores já no estado final, e não no meio do esmaecimento.
    reducedMotion: 'reduce',
  },
  webServer: {
    // A vitrine já construída (`npm run build`), contra o banco descartável do seed.
    command: `npx next start -p ${PORTA}`,
    cwd: 'apps/site',
    port: PORTA,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: process.env.A11Y_DATABASE_URL ?? '',
      PAINEL_URL: 'http://localhost:3100',
      DOMINIO_VITRINES: 'localhost',
      ARQUIVOS_DIR: '../../.tmp/arquivos-a11y',
    },
  },
});
