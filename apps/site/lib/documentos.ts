/** "Lei Ordinária nº 1.245/2026": o mesmo título no painel e no histórico. */
export { tituloDoDocumento } from '@portal/db';

/** Endereço permanente do documento: /documentos/{tipo}/{ano}/{numero} */
export function enderecoDoDocumento({ tipoSlug, numero, ano }: { tipoSlug: string; numero: number; ano: number }): string {
  return `/documentos/${tipoSlug}/${ano}/${numero}`;
}
