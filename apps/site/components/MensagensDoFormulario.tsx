import type { ReactNode } from 'react';
import { Icone } from './Icone';

/** `aria-describedby` com a ajuda e o erro do campo, quando houver. */
export function descricaoDoCampo(id: string, ajuda: boolean, erro?: string): string | undefined {
  const ids = [ajuda ? `${id}-ajuda` : null, erro ? `${id}-erro` : null].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}

/** Erro logo abaixo do campo, ligado a ele por `aria-describedby` (`{id}-erro`). */
export function ErroDoCampo({ id, erro }: { id: string; erro?: string }) {
  return erro ? (
    <p id={`${id}-erro`} className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-erro">
      <Icone nome="alerta" className="mt-0.5 size-4" />
      {erro}
    </p>
  ) : null;
}

/** Aviso de erro do formulário inteiro: o leitor de tela anuncia na hora. */
export function AvisoDeErro({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="a11y-hc-fundo flex items-start gap-3 rounded-xl border border-erro/30 bg-erro-fundo p-4 font-semibold text-erro-forte">
      <Icone nome="alerta" className="mt-0.5" />
      <span>{children}</span>
    </p>
  );
}
