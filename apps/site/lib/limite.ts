/**
 * Limite de envios por chave (ex.: órgão + IP), em janela deslizante, na memória do
 * processo. A vitrine roda num container só; com mais de uma instância, cada uma
 * contaria a sua: aí o contador vai para um armazenamento compartilhado.
 */
const usos = new Map<string, number[]>();
/** Não cresce sem limite: acima disso, saem as chaves usadas há mais tempo. */
const MAXIMO_DE_CHAVES = 10_000;

function recentes(chave: string, janelaMs: number, agora: number): number[] {
  return (usos.get(chave) ?? []).filter((instante) => agora - instante < janelaMs);
}

/**
 * Confere e já registra o uso, no mesmo passo: devolve `false` se a janela está cheia.
 * Chame antes do primeiro `await` da action (Turnstile, banco). Conferir agora e registrar
 * depois deixava passar quantos envios simultâneos chegassem enquanto o primeiro esperava,
 * e não contava as tentativas reprovadas no Turnstile.
 */
export function consumirUso(chave: string, limite: number, janelaMs: number, agora = Date.now()): boolean {
  const lista = recentes(chave, janelaMs, agora);
  if (lista.length >= limite) return false;
  lista.push(agora);
  // Reinserir põe a chave no fim: o `Map` guarda a ordem, e as do começo são as mais antigas.
  usos.delete(chave);
  usos.set(chave, lista);
  while (usos.size > MAXIMO_DE_CHAVES) {
    const maisAntiga = usos.keys().next().value;
    if (maisAntiga === undefined) break;
    usos.delete(maisAntiga);
  }
  return true;
}

/** Só para os testes. */
export function esquecerUsos(): void {
  usos.clear();
}
