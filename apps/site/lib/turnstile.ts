/**
 * Turnstile (Cloudflare), o anti-robô dos formulários do cidadão. Desligado sem as
 * variáveis (desenvolvimento). Cada domínio de órgão precisa estar no widget: a
 * gestão por domínio entra com a Fase 7.
 */
const VERIFICACAO = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Chave pública do widget, ou `null` com o Turnstile desligado. */
export function chaveDoTurnstile(): string | null {
  return process.env.TURNSTILE_SITE_KEY || null;
}

/**
 * Confere o token que o widget pôs no formulário. Sem `TURNSTILE_SECRET_KEY`, não
 * confere. Se a Cloudflare não responder, deixa passar: Ouvidoria e e-SIC são serviço
 * público e não podem depender de terceiro (o limite por IP continua valendo). Token
 * ausente com o Turnstile ligado é robô, e não passa.
 */
export async function verificarTurnstile(token: FormDataEntryValue | null, ip: string | null): Promise<boolean> {
  const segredo = process.env.TURNSTILE_SECRET_KEY;
  if (!segredo) return true;
  if (typeof token !== 'string' || !token) return false;
  try {
    const corpo = new URLSearchParams({ secret: segredo, response: token });
    if (ip) corpo.set('remoteip', ip);
    const resposta = await fetch(VERIFICACAO, { method: 'POST', body: corpo, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    const dados = (await resposta.json()) as { success?: boolean };
    return dados.success === true;
  } catch {
    return true;
  }
}
