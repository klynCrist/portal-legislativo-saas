/**
 * IP de quem fez a requisição. Atrás da Cloudflare vem em `cf-connecting-ip`;
 * atrás de outro proxy reverso, no primeiro endereço do `x-forwarded-for`.
 * Serve para a auditoria e o limite de envios (registro de acesso), não para
 * controle de acesso. Usado no painel e nos formulários do cidadão na vitrine.
 */
export function ipDaRequisicao(cabecalhos: Headers): string | null {
  const cloudflare = cabecalhos.get('cf-connecting-ip')?.trim();
  if (cloudflare) return cloudflare;
  const encaminhado = cabecalhos.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (encaminhado) return encaminhado;
  return cabecalhos.get('x-real-ip')?.trim() || null;
}
