import path from 'node:path';
import type { NextConfig } from 'next';

/** Imagem de até 10 MB (limite em packages/arquivos) mais a sobra do multipart. */
const LIMITE_DO_ENVIO = '12mb';

// Pacotes do workspace (`@portal/*`) são transpilados automaticamente no App Router.
const nextConfig: NextConfig = {
  // Imagem Docker enxuta: só o server.js e os arquivos que ele usa.
  output: 'standalone',
  // Raiz do monorepo, para o standalone levar os pacotes do workspace.
  outputFileTracingRoot: path.join(__dirname, '../..'),
  experimental: {
    // Upload de imagem pelas Server Actions (o padrão é 1 MB).
    serverActions: { bodySizeLimit: LIMITE_DO_ENVIO },
    // O proxy guarda o corpo da requisição em memória; acima do limite, ele seria cortado.
    proxyClientMaxBodySize: LIMITE_DO_ENVIO,
  },
};

export default nextConfig;
