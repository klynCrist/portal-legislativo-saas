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

/** Prévia do construtor: a única página da vitrine que aparece numa moldura (a do painel). */
export const CAMINHO_DA_PREVIA = '/previa';

/** Origem (protocolo, host e porta) do painel, ou `null` se `PAINEL_URL` não for um endereço. */
export function origemDoPainel(painelUrl: string): string | null {
  try {
    return new URL(painelUrl).origin;
  } catch {
    return null;
  }
}

/**
 * Quem pode exibir a página dentro de uma moldura (iframe). A vitrine não aparece dentro
 * de outros sites, o que impede, por exemplo, um botão falso por cima do formulário da
 * Ouvidoria; só a prévia do construtor aceita moldura, e só a do painel.
 */
export function cabecalhosDeMoldura(pathname: string, painelUrl: string): Record<string, string> {
  const caminho = pathname.toLowerCase().replace(/\/+$/, '');
  const painel = origemDoPainel(painelUrl);
  if (caminho === CAMINHO_DA_PREVIA && painel) return { 'Content-Security-Policy': `frame-ancestors ${painel}` };
  return { 'Content-Security-Policy': "frame-ancestors 'none'", 'X-Frame-Options': 'DENY' };
}
