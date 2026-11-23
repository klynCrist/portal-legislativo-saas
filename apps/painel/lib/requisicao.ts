// O IP da requisição mora em @portal/ui: a vitrine usa o mesmo nos formulários do cidadão.
export { ipDaRequisicao } from '@portal/ui';

/**
 * Endereço de uma página na vitrine do órgão. `URL_DA_VITRINE` é um modelo com
 * `{slug}`: "https://{slug}.<vitrines>" em produção, "http://{slug}.localhost:3001"
 * no desenvolvimento. Sem a variável, não há link.
 */
export function enderecoNaVitrine(slug: string, caminho = '/', modelo = process.env.URL_DA_VITRINE): string | null {
  if (!modelo?.includes('{slug}')) return null;
  return `${modelo.replace('{slug}', slug).replace(/\/+$/, '')}${caminho}`;
}
