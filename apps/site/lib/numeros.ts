/**
 * Contagem animada do bloco "Números": o texto que a Câmara escreveu ("5.000", "98%",
 * "R$ 1,2 mi", "+300") separado em partes, para o número subir do zero até o valor sem
 * mexer no resto. Escrito do jeito brasileiro: ponto no milhar e vírgula nos decimais. O
 * último quadro é sempre o texto original, letra por letra.
 */
export interface NumeroContavel {
  antes: string;
  valor: number;
  casas: number;
  /** Escrito com ponto no milhar ("5.000"): a contagem também mostra o ponto. */
  agrupado: boolean;
  depois: string;
}

/** Milhares com ponto ("1.234.567") ou só algarismos ("2026"), com vírgula decimal opcional. */
const NUMERO = /(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?/;

/**
 * O primeiro número do texto, pronto para contar; `null` quando não há número ou quando
 * ele não está no jeito brasileiro ("1.5", "2,5,3"): esses aparecem sem animação.
 */
export function lerNumeroContavel(texto: string): NumeroContavel | null {
  const achado = NUMERO.exec(texto);
  if (!achado) return null;
  const [inteiro, decimais = ''] = [achado[1] ?? '', achado[2]];
  const depois = texto.slice(achado.index + achado[0].length);
  // Número que continua depois do trecho lido (ponto ou vírgula e mais algarismos): não é nosso formato.
  if (/^[.,]\d/.test(depois)) return null;
  const valor = Number(`${inteiro.replaceAll('.', '')}.${decimais || '0'}`);
  if (!Number.isFinite(valor)) return null;
  return { antes: texto.slice(0, achado.index), valor, casas: decimais.length, agrupado: inteiro.includes('.'), depois };
}

/** Desacelera no fim, como um contador mecânico parando. */
function suavizar(progresso: number): number {
  return progresso >= 1 ? 1 : 1 - 2 ** (-10 * progresso);
}

/** O texto num instante da contagem (`progresso` de 0 a 1), com as mesmas casas e o mesmo agrupamento do original. */
export function textoDaContagem(numero: NumeroContavel, progresso: number): string {
  const formato = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: numero.casas,
    maximumFractionDigits: numero.casas,
    useGrouping: numero.agrupado,
  });
  const atual = numero.valor * suavizar(Math.min(1, Math.max(0, progresso)));
  return `${numero.antes}${formato.format(atual)}${numero.depois}`;
}
