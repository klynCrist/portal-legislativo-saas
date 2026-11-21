interface IdentificacaoDoDocumento {
  tipo: string;
  numero: number;
  ano: number;
}

/** "Lei Ordinária nº 1.245/2026" */
export function tituloDoDocumento({ tipo, numero, ano }: IdentificacaoDoDocumento): string {
  return `${tipo} nº ${new Intl.NumberFormat('pt-BR').format(numero)}/${ano}`;
}

/** Endereço permanente do documento: /documentos/{tipo}/{ano}/{numero} */
export function enderecoDoDocumento({ tipoSlug, numero, ano }: { tipoSlug: string; numero: number; ano: number }): string {
  return `/documentos/${tipoSlug}/${ano}/${numero}`;
}
