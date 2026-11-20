import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// O Prisma 7 não carrega o .env sozinho. Variável já definida (ex.: nos testes) tem prioridade.
if (!process.env.DATABASE_URL_OWNER && existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Migrations rodam com o dono das tabelas, nunca com o papel da aplicação.
    url: process.env.DATABASE_URL_OWNER,
  },
});
