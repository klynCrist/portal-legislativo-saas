import type { SituacaoDePublicacao } from '@portal/db';
import { z } from 'zod';

/**
 * Situação do que entra e sai do portal com um "publicado" (evento, documento, item
 * de transparência). Notícia tem a sua (com agendamento e arquivo), em `noticias.ts`.
 */
export const OPCOES_DE_PUBLICACAO = [
  { valor: 'rascunho', rotulo: 'Rascunho', descricao: 'Fica só no painel.' },
  { valor: 'publicado', rotulo: 'Publicado', descricao: 'Aparece no portal assim que salvar.' },
] as const;

/** Campo do formulário: "rascunho" ou "publicado". */
export const campoDePublicacao = z.enum(['rascunho', 'publicado'], { error: 'Escolha a situação.' });

/** Filtro das listas. */
export const FILTRO_DE_PUBLICACAO: readonly { valor: SituacaoDePublicacao; rotulo: string }[] = [
  { valor: 'publicado', rotulo: 'Publicados' },
  { valor: 'rascunho', rotulo: 'Rascunhos' },
];

export function situacaoDoParametro(valor: string | undefined): SituacaoDePublicacao | null {
  return valor === 'publicado' || valor === 'rascunho' ? valor : null;
}
