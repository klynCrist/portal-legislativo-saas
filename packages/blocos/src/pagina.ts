import { BLOCOS_CAMARA_V1, PAGINA_INICIAL_CAMARA_V1, type PropsDoBloco, type TipoDeBloco } from './camara-v1';
import type { DadosDaPagina } from './tipos';

/** Bloco pronto para desenhar: tipo conhecido e propriedades conferidas (com os padrões). */
export type BlocoDaPagina = { [T in TipoDeBloco]: { id: string; tipo: T; props: PropsDoBloco<T> } }[TipoDeBloco];

export function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export function ehTipoDeBloco(tipo: unknown): tipo is TipoDeBloco {
  return typeof tipo === 'string' && Object.hasOwn(BLOCOS_CAMARA_V1, tipo);
}

/**
 * Os blocos de uma página, conferidos um a um: tipo desconhecido ou dado que não é
 * objeto fica de fora (e conta em `ignorados`), sem derrubar a página. Propriedade com
 * defeito vira o valor padrão do bloco.
 */
export function lerPagina(dados: unknown): { blocos: BlocoDaPagina[]; ignorados: number } {
  const conteudo = ehObjeto(dados) && Array.isArray(dados.content) ? dados.content : [];
  const blocos: BlocoDaPagina[] = [];
  let ignorados = 0;
  for (const [indice, bloco] of conteudo.entries()) {
    if (!ehObjeto(bloco) || !ehTipoDeBloco(bloco.type) || !ehObjeto(bloco.props)) {
      ignorados += 1;
      continue;
    }
    const tipo = bloco.type;
    const leitura = BLOCOS_CAMARA_V1[tipo].esquema.safeParse(bloco.props);
    if (!leitura.success) {
      ignorados += 1;
      continue;
    }
    const id = typeof bloco.props.id === 'string' && bloco.props.id ? bloco.props.id : `${tipo}-${indice}`;
    blocos.push({ id, tipo, props: leitura.data } as BlocoDaPagina);
  }
  return { blocos, ignorados };
}

/** Páginas iniciais de cada template e versão (por ora, só o Câmara v1). */
const PAGINAS_INICIAIS: Record<string, Record<number, DadosDaPagina>> = {
  camara: { 1: PAGINA_INICIAL_CAMARA_V1 },
};

/** Uma página própria nova (Fase 8a): só o título, sem blocos; o órgão monta no construtor. */
export function paginaEmBranco(titulo: string): DadosDaPagina {
  return { root: { props: { titulo } }, content: [] };
}

export function paginaInicialPadrao(template: string, versao: number): DadosDaPagina {
  return PAGINAS_INICIAIS[template]?.[versao] ?? PAGINA_INICIAL_CAMARA_V1;
}

/**
 * Os blocos da página inicial do órgão: os publicados, ou os da página padrão do
 * template quando o órgão ainda não tem a sua (ou quando nenhum bloco publicado serve).
 */
export function blocosDaPaginaInicial(publicado: unknown, template: string, versao: number): BlocoDaPagina[] {
  const { blocos } = lerPagina(publicado);
  return blocos.length > 0 ? blocos : lerPagina(paginaInicialPadrao(template, versao)).blocos;
}
