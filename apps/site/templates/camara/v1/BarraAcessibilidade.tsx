'use client';

import Link from 'next/link';
import { usePreferenciasDeLeitura } from './usePreferenciasDeLeitura';

const BOTAO =
  'rounded px-2 py-1 hover:underline focus:outline-2 focus:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export function BarraAcessibilidade() {
  const p = usePreferenciasDeLeitura();

  return (
    <section aria-label="Ferramentas de acessibilidade" className="a11y-hc-fundo bg-primaria text-sm text-primaria-texto">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-1 px-4 py-1">
        <span className="mr-2 hidden sm:inline">Acessibilidade:</span>
        <button type="button" className={BOTAO} onClick={p.diminuirFonte} disabled={p.noMinimo} aria-label="Diminuir o tamanho da fonte">
          <span aria-hidden="true">A-</span>
        </button>
        <button type="button" className={BOTAO} onClick={p.fontePadrao} aria-label="Tamanho padrão da fonte">
          <span aria-hidden="true">A</span>
        </button>
        <button type="button" className={BOTAO} onClick={p.aumentarFonte} disabled={p.noMaximo} aria-label="Aumentar o tamanho da fonte">
          <span aria-hidden="true">A+</span>
        </button>
        <button type="button" className={BOTAO} onClick={p.alternarContraste} aria-pressed={p.altoContraste}>
          Alto contraste
        </button>
        <Link href="/acessibilidade" className={BOTAO}>
          Sobre a acessibilidade
        </Link>
      </div>
    </section>
  );
}
