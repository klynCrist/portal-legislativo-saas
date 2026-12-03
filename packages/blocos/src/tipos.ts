/**
 * Páginas montadas com blocos (Fase 6), no formato de dados do construtor (Puck): a
 * raiz com as propriedades da página e a lista de blocos, cada um com o tipo e as
 * propriedades (o `id` vem do construtor). O que o banco guarda é exatamente isto.
 */
export interface BlocoNosDados {
  type: string;
  props: { id: string } & Record<string, unknown>;
}

export interface DadosDaPagina {
  root: { props: Record<string, unknown> };
  content: BlocoNosDados[];
}
