import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * PDF de até 20 MB (imagem, 10 MB; limites em packages/arquivos) mais a sobra do
 * multipart e dos outros campos. Em produção, o proxy da frente (nginx, Caddy) precisa
 * aceitar o mesmo tamanho.
 */
const LIMITE_DO_ENVIO = '22mb';

// Pacotes do workspace (`@portal/*`) são transpilados automaticamente no App Router.
const nextConfig: NextConfig = {
  // Imagem Docker enxuta: só o server.js e os arquivos que ele usa.
  output: 'standalone',
  // Raiz do monorepo, para o standalone levar os pacotes do workspace.
  outputFileTracingRoot: path.join(__dirname, '../..'),
  // O rastreio leva o .node do sharp, mas não as bibliotecas que ele carrega (libvips: .so
  // no Linux, em @img/sharp-libvips-*; .dll no Windows). Sem elas, o sharp não abre e
  // falham o envio de imagens e as ações que importam o processamento (até salvar o
  // rascunho do construtor).
  outputFileTracingIncludes: {
    '/*': ['../../node_modules/@img/**/*'],
    '/**': ['../../node_modules/@img/**/*'],
  },
  experimental: {
    // Envio de imagens e PDFs pelas Server Actions (o padrão é 1 MB).
    serverActions: { bodySizeLimit: LIMITE_DO_ENVIO },
    // O proxy guarda o corpo da requisição em memória; acima do limite, ele seria cortado.
    proxyClientMaxBodySize: LIMITE_DO_ENVIO,
  },
  // O painel nunca aparece dentro de outro site: um botão falso por cima de "Publicar" ou
  // "Excluir" (clickjacking) não tem onde ficar. A prévia do construtor é o contrário: a
  // vitrine dentro do painel, e quem libera é a vitrine (proxy dela).
  async headers() {
    return [
      {
        source: '/:caminho*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        ],
      },
    ];
  },
};

export default nextConfig;
