export interface RedeSocial {
  nome: string;
  url: string;
}

const REDES = [
  ['facebook', 'Facebook'],
  ['instagram', 'Instagram'],
  ['youtube', 'YouTube'],
  ['x', 'X (Twitter)'],
] as const;

/** Lê o JSON de redes do órgão, mantendo só endereços https (nada de `javascript:` ou `http:`). */
export function redesDoOrgao(valor: unknown): RedeSocial[] {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return [];
  const registro = valor as Record<string, unknown>;
  return REDES.flatMap(([chave, nome]) => {
    const url = registro[chave];
    if (typeof url !== 'string') return [];
    try {
      const endereco = new URL(url);
      return endereco.protocol === 'https:' ? [{ nome, url: endereco.toString() }] : [];
    } catch {
      return [];
    }
  });
}
