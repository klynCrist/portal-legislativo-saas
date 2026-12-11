/**
 * Peças comuns às gravações do Painel do Órgão (notícias, agenda, documentos,
 * transparência).
 */
/** O id gravado ou o motivo da recusa (a tela mostra a mensagem no campo certo). */
export type Resultado<Erro extends string> = { ok: true; id: string } | { ok: false; erro: Erro };

/** Publicado ou rascunho: filtro das listas do painel para o que tem `publicado`. */
export type SituacaoDePublicacao = 'publicado' | 'rascunho';

/**
 * Violação de índice único. A conferência dentro da transação não pega duas pessoas
 * salvando o mesmo endereço (ou número) ao mesmo tempo; o índice pega. Pelo código do
 * erro, não por `instanceof`: o cliente do Prisma é um só no processo, mas o Next carrega
 * a classe do erro uma vez por camada (veja `cliente.ts`).
 */
export function violouUnicidade(erro: unknown): boolean {
  return typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === 'P2002';
}

/**
 * Ação e verbo da auditoria para o que entra e sai do portal pelo `publicado`
 * (evento, documento, item de transparência). `antes` nulo: o registro está sendo
 * criado; criado já publicado fica num registro só, com a ação de publicar.
 */
export function mudancaDePublicacao(
  antes: boolean | null,
  depois: boolean,
): { acao: 'criado' | 'publicado' | 'despublicado' | 'alterado'; verbo: string } {
  if (antes === null) return depois ? { acao: 'publicado', verbo: 'Publicou' } : { acao: 'criado', verbo: 'Criou' };
  if (!antes && depois) return { acao: 'publicado', verbo: 'Publicou' };
  if (antes && !depois) return { acao: 'despublicado', verbo: 'Tirou do ar' };
  return { acao: 'alterado', verbo: 'Alterou' };
}
