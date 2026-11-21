/**
 * IP de quem fez a requisição. Atrás da Cloudflare vem em `cf-connecting-ip`;
 * atrás de outro proxy reverso, no primeiro endereço do `x-forwarded-for`.
 * Serve para a auditoria (registro de acesso), não para controle de acesso.
 */
export function ipDaRequisicao(cabecalhos: Headers): string | null {
  const cloudflare = cabecalhos.get('cf-connecting-ip')?.trim();
  if (cloudflare) return cloudflare;
  const encaminhado = cabecalhos.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (encaminhado) return encaminhado;
  return cabecalhos.get('x-real-ip')?.trim() || null;
}

/**
 * Endereço de uma página na vitrine do órgão. `URL_DA_VITRINE` é um modelo com
 * `{slug}`: "https://{slug}.<vitrines>" em produção, "http://{slug}.localhost:3001"
 * no desenvolvimento. Sem a variável, não há link.
 */
export function enderecoNaVitrine(slug: string, caminho = '/', modelo = process.env.URL_DA_VITRINE): string | null {
  if (!modelo?.includes('{slug}')) return null;
  return `${modelo.replace('{slug}', slug).replace(/\/+$/, '')}${caminho}`;
}
