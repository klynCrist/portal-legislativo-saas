'use client';

import type { GrupoDoMenu, ItemDoMenu } from '@portal/db/menu';
import { createContext, useContext } from 'react';
import type { Destino } from '@/lib/menu/operacoes';

/** Página própria do órgão, como o editor mostra (as fora do ar não aparecem no portal). */
export interface PaginaPropriaNoEditor {
  id: string;
  titulo: string;
  slug: string;
  publicada: boolean;
}

/** O que cada item do editor usa: os textos e as operações sobre o menu. */
export interface EditorDoMenuApi {
  grupos: GrupoDoMenu[];
  /** O texto do item no portal (o escrito ou o padrão da página). */
  nome: (item: ItemDoMenu) => string;
  /** Para onde o item leva e, se for o caso, por que não aparece no portal. */
  destino: (item: ItemDoMenu) => { texto: string; aviso?: string };
  /** O texto que vale quando o campo fica vazio (só páginas). */
  rotuloPadrao: (item: ItemDoMenu) => string | null;
  mover: (id: string, passo: -1 | 1) => void;
  moverPara: (id: string, destino: Destino) => void;
  atualizar: (id: string, mudanca: { rotulo?: string; url?: string }) => void;
  remover: (id: string) => void;
}

export const ContextoDoEditor = createContext<EditorDoMenuApi | null>(null);

export function useEditorDoMenu(): EditorDoMenuApi {
  const editor = useContext(ContextoDoEditor);
  if (!editor) throw new Error('useEditorDoMenu fora do EditorDoMenu');
  return editor;
}
