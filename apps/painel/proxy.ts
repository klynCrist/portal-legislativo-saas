import { getSessionCookie } from '@portal/auth/cookies';
import { type NextRequest, NextResponse } from 'next/server';

/** Rotas que funcionam sem login. */
const PUBLICAS = ['/login', '/convite'];

/**
 * Checagem otimista: sem cookie de sessão, manda para o login. A checagem de
 * verdade (sessão válida, papel, vínculo com o órgão) fica em `lib/sessao.ts`,
 * chamada por cada página e Server Action.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const publica = PUBLICAS.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`));
  if (publica || getSessionCookie(request)) return NextResponse.next();

  const login = new URL('/login', request.url);
  if (pathname !== '/') login.searchParams.set('destino', pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ['/((?!api/auth|_next/|favicon.ico).*)'],
};
