/**
 * Decide o que o proxy do site faz com cada requisição.
 *
 * Fica separado do `proxy.ts` para ser testável sem o runtime do Next.
 * O órgão é identificado SEMPRE pelo host da requisição; nada que venha do
 * caminho, da query string ou de formulários escolhe o órgão.
 */

const HOST_VALIDO =
  /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

/** Rotas que existem só no painel central; nos portais, redirecionam para lá. */
const ROTAS_DO_PAINEL = ['/admin', '/login'];

export type Decisao =
  | { tipo: 'redirecionar'; destino: string }
  | { tipo: 'reescrever'; caminho: string }
  | { tipo: 'rejeitar' };

/** Minúsculas, sem porta e sem ponto final. Retorna `null` se o host for inválido. */
export function normalizarHost(bruto: string | null | undefined): string | null {
  if (!bruto) return null;
  const host = bruto.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  return HOST_VALIDO.test(host) ? host : null;
}

function ehRotaDoPainel(pathname: string): boolean {
  const caminho = pathname.toLowerCase().replace(/\/+$/, '');
  return ROTAS_DO_PAINEL.some((rota) => caminho === rota || caminho.startsWith(`${rota}/`));
}

export function decidirRota(
  hostBruto: string | null,
  pathname: string,
  painelUrl: string,
): Decisao {
  const host = normalizarHost(hostBruto);

  if (ehRotaDoPainel(pathname)) {
    const destino = new URL('/login', painelUrl);
    if (host) destino.searchParams.set('dominio', host);
    return { tipo: 'redirecionar', destino: destino.toString() };
  }

  if (!host) return { tipo: 'rejeitar' };

  return { tipo: 'reescrever', caminho: pathname === '/' ? `/${host}` : `/${host}${pathname}` };
}
