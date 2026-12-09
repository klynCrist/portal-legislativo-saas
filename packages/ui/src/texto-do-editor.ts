/**
 * Ponte entre o texto gravado e o editor de texto rico do painel. Sem dependências: roda
 * também no navegador (o construtor recebe os blocos do rascunho no cliente).
 */

/** O que o editor grava sempre começa por um bloco; o texto de antes do editor, não. */
export const PARECE_HTML = /^\s*<(?:p|h[1-6]|ul|ol|blockquote|div)[\s>/]/i;

/**
 * O valor para abrir no editor: o HTML gravado continua como está (o editor só aceita o
 * que conhece); o texto de antes do editor vira um parágrafo por trecho separado por
 * linha em branco, como a vitrine mostrava.
 */
export function htmlParaOEditor(valor: string | null | undefined): string {
  if (!valor?.trim()) return '';
  if (PARECE_HTML.test(valor)) return valor;
  return valor
    .split(/\n\s*\n/)
    .map((paragrafo) => paragrafo.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((paragrafo) => `<p>${paragrafo.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
    .join('');
}

/**
 * O texto sem as marcações, para contar e ver se ficou vazio onde o servidor não lê o HTML
 * (o construtor confere os blocos no navegador). Aproximado: a leitura de verdade, com a
 * lista do que é permitido, é a de `@portal/ui/texto-rico`.
 */
export function textoSemMarcacao(valor: string | null | undefined): string {
  if (!valor) return '';
  const texto = PARECE_HTML.test(valor)
    ? valor
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&')
    : valor;
  return texto.replace(/\s+/g, ' ').trim();
}
