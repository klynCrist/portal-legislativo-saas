import { type NextRequest, NextResponse } from 'next/server';
import { cabecalhosDeMoldura, decidirRota } from '@/lib/roteamento';

export function proxy(request: NextRequest) {
  const painelUrl = process.env.PAINEL_URL ?? 'http://localhost:3000';
  const decisao = decidirRota(request.headers.get('host'), request.nextUrl.pathname, painelUrl);

  switch (decisao.tipo) {
    case 'redirecionar':
      return NextResponse.redirect(decisao.destino, 307);
    case 'reescrever': {
      const url = request.nextUrl.clone();
      url.pathname = decisao.caminho;
      const resposta = NextResponse.rewrite(url);
      for (const [nome, valor] of Object.entries(cabecalhosDeMoldura(request.nextUrl.pathname, painelUrl))) {
        resposta.headers.set(nome, valor);
      }
      return resposta;
    }
    case 'rejeitar':
      return new NextResponse('Domínio inválido', { status: 400 });
  }
}

export const config = {
  // Fora do proxy: rotas de API, arquivos do Next e arquivos na raiz com extensão
  // (favicon.ico, logo.png...), que não pertencem a um órgão específico.
  matcher: ['/((?!api/|_next/|[\\w-]+\\.\\w+).*)'],
};
