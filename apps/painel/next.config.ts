import path from 'node:path';
import type { NextConfig } from 'next';

// Pacotes do workspace (`@portal/*`) são transpilados automaticamente no App Router.
const nextConfig: NextConfig = {
  // Imagem Docker enxuta: só o server.js e os arquivos que ele usa.
  output: 'standalone',
  // Raiz do monorepo, para o standalone levar os pacotes do workspace.
  outputFileTracingRoot: path.join(__dirname, '../..'),
};

export default nextConfig;
