/**
 * Dados do construtor (Fase 6b), sem React nem banco: o que vai para o rascunho e o que o
 * construtor abre. O Puck guarda mais coisas no estado dele (zonas, campos de controle);
 * o rascunho fica só com a raiz e os blocos, no formato que a vitrine lê.
 */
import { type DadosDaPagina, lerPagina, paginaInicialPadrao } from '@portal/blocos';

/** Zona da lista de blocos da página no Puck (a raiz). */
export const ZONA_DA_PAGINA = 'root:default-zone';

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Só a raiz e os blocos (tipo e propriedades), na ordem. Serve para gravar o rascunho e
 * para comparar: abrir o construtor sem mexer em nada não cria rascunho.
 */
export function paraRascunho(dados: unknown): DadosDaPagina {
  const raiz = ehObjeto(dados) && ehObjeto(dados.root) && ehObjeto(dados.root.props) ? dados.root.props : {};
  const conteudo = ehObjeto(dados) && Array.isArray(dados.content) ? dados.content : [];
  return {
    root: { props: { ...raiz } },
    content: conteudo.flatMap((bloco) =>
      ehObjeto(bloco) && typeof bloco.type === 'string' && ehObjeto(bloco.props) && typeof bloco.props.id === 'string'
        ? [{ type: bloco.type, props: { ...bloco.props, id: bloco.props.id } }]
        : [],
    ),
  };
}

/** Rascunho como texto, para saber se mudou desde a última gravação. */
export function assinaturaDoRascunho(dados: unknown): string {
  return JSON.stringify(paraRascunho(dados));
}

/**
 * O que o construtor abre: o rascunho, se houver; senão, o que a vitrine mostra hoje (a
 * página publicada ou, se ela não tiver nenhum bloco que sirva, a padrão do template).
 */
export function dadosParaOConstrutor(pagina: { rascunho: unknown; publicado: unknown; template: string; templateVersao: number }): DadosDaPagina {
  if (pagina.rascunho) return paraRascunho(pagina.rascunho);
  if (lerPagina(pagina.publicado).blocos.length > 0) return paraRascunho(pagina.publicado);
  // Sem nenhum bloco que sirva, a vitrine mostra a padrão; o construtor também.
  return paraRascunho(paginaInicialPadrao(pagina.template, pagina.templateVersao));
}
