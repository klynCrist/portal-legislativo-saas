/** Papéis de órgão que exigem verificação em duas etapas. */
const PAPEIS_QUE_EXIGEM = new Set(['owner', 'admin']);

/**
 * A verificação em duas etapas é obrigatória para o Super Admin e para quem é
 * administrador em qualquer órgão (a exigência é da conta, não do órgão ativo).
 */
export function exigeSegundoFator(perfil: { superAdmin: boolean; papeisNosOrgaos: readonly string[] }): boolean {
  return perfil.superAdmin || perfil.papeisNosOrgaos.some((papel) => PAPEIS_QUE_EXIGEM.has(papel));
}

/** Chave para digitar no aplicativo quando não dá para ler o QR code, em blocos de 4. */
export function chaveManual(uriOtpauth: string): string {
  const segredo = new URL(uriOtpauth).searchParams.get('secret') ?? '';
  return segredo.match(/.{1,4}/g)?.join(' ') ?? '';
}
