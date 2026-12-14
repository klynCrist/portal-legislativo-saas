'use client';

import type { ProblemaDaPagina, TipoDePagina } from '@portal/blocos';
import { createContext, useContext } from 'react';
import type { ConflitoNoConstrutor } from './acoes';

/** Como está o rascunho, para o cabeçalho do construtor. */
export type SituacaoDoRascunho =
  | { tipo: 'sem-alteracoes' }
  | { tipo: 'alterado' }
  | { tipo: 'salvando' }
  | { tipo: 'salvo'; em: string; por: string | null }
  | { tipo: 'erro'; mensagem: string };

export interface VersaoNaTela {
  id: string;
  publicadaEm: string;
  publicadaPor: string;
  blocos: number;
}

/**
 * O que as partes do construtor (cabeçalho, prévia, barra do bloco) leem e fazem. Fica
 * num contexto, e não nas props das substituições do Puck, porque o Puck refaz a prévia
 * quando o objeto das substituições muda: ele é criado uma vez só.
 */
export interface Construtor {
  /** A página inicial ou uma página própria (Fase 8a). */
  tipoDaPagina: TipoDePagina;
  /** Título no cabeçalho do construtor e na moldura da prévia. */
  tituloDaPagina: string;
  /** No ar na vitrine. Página própria nova ou tirada do ar não está: publicar a põe. */
  noAr: boolean;
  situacao: SituacaoDoRascunho;
  /** Há um rascunho guardado (ou alterações a guardar) diferente do publicado. */
  temRascunho: boolean;
  publicadaEm: string | null;
  podePublicar: boolean;
  publicando: boolean;
  problemas: ProblemaDaPagina[];
  conflito: ConflitoNoConstrutor | null;
  /** Aviso depois de publicar, descartar ou restaurar (lido em voz alta). */
  aviso: string | null;
  versoes: VersaoNaTela[];
  nomeDoOrgao: string;
  enderecoDaVitrine: string | null;
  enderecoDaPrevia: string | null;
  fuso: string;
  publicarAgora: () => Promise<void>;
  descartarAgora: () => Promise<void>;
  restaurarAgora: (versaoId: string) => Promise<void>;
  /** Conflito: recarregar com o rascunho da outra pessoa ou gravar o seu por cima. */
  resolverConflito: (como: 'recarregar' | 'sobrescrever') => Promise<void>;
  /** Grava o que falta e sai para o painel. */
  sairParaOPainel: () => Promise<void>;
  fecharProblemas: () => void;
}

export const ContextoDoConstrutor = createContext<Construtor | null>(null);

export function useConstrutor(): Construtor {
  const construtor = useContext(ContextoDoConstrutor);
  if (!construtor) throw new Error('useConstrutor fora do construtor');
  return construtor;
}

/** Data e hora no fuso do órgão, como o resto do painel. */
export function dataEHora(instante: string, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: fuso }).format(new Date(instante));
}

export function hora(instante: string, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short', timeZone: fuso }).format(new Date(instante));
}
