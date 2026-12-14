/**
 * O texto de uma página montada com blocos, sem marcações, para a busca da vitrine (Fase
 * 8a): o painel grava junto com a publicação, e a busca procura nele sem ler o JSON.
 */
import { textoSemMarcacao } from '@portal/ui/texto-do-editor';
import { camposDeTextoRico } from './camara-v1';
import { ehObjeto, lerPagina } from './pagina';

/**
 * Propriedades dos blocos que são texto para o cidadão. O resto é endereço, imagem ou
 * opção de desenho, e não pode entrar na busca ("https", "gradiente"). Bloco novo com
 * texto em outra propriedade: acrescente o nome aqui.
 */
const CAMPOS_DE_TEXTO = new Set([
  'titulo',
  'descricao',
  'rotulo',
  'texto',
  'resumo',
  'numero',
  'etiqueta',
  'botao',
  'endereco',
  'descricaoDaImagem',
  'descricaoDaCapa',
  'pergunta',
  'resposta',
  'legenda',
  'nome',
]);

/** Tamanho máximo do texto guardado para a busca. */
export const TAMANHO_DO_TEXTO_DA_BUSCA = 50_000;

function coletar(valor: unknown, chave: string, ricos: ReadonlySet<string>, partes: string[]): void {
  if (typeof valor === 'string') {
    if (CAMPOS_DE_TEXTO.has(chave) && valor.trim()) partes.push(ricos.has(chave) ? textoSemMarcacao(valor) : valor);
    return;
  }
  if (Array.isArray(valor)) {
    for (const item of valor) coletar(item, chave, ricos, partes);
    return;
  }
  if (ehObjeto(valor)) {
    for (const [nome, item] of Object.entries(valor)) coletar(item, nome, ricos, partes);
  }
}

/** Os textos dos blocos da página, na ordem, em uma linha só. */
export function textoDaPagina(dados: unknown): string {
  const partes: string[] = [];
  for (const bloco of lerPagina(dados).blocos) {
    coletar(bloco.props, '', new Set(camposDeTextoRico(bloco.tipo)), partes);
  }
  return partes.join(' ').replace(/\s+/g, ' ').trim().slice(0, TAMANHO_DO_TEXTO_DA_BUSCA);
}
