'use client';

import Link from 'next/link';
import { Icone } from '@/components/Icone';
import { usePreferenciasDeLeitura } from './usePreferenciasDeLeitura';

const BOTAO =
  'inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 decoration-1 underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:no-underline';

/** Fonte de 87,5% a 200%, alto contraste e o caminho para a página de acessibilidade (padrão gov.br). */
export function BarraAcessibilidade() {
  const p = usePreferenciasDeLeitura();

  return (
    <section
      aria-label="Ferramentas de acessibilidade"
      className="sobre-primaria a11y-hc-fundo nao-imprimir bg-primaria text-sm text-primaria-texto"
    >
      <div className="container-portal flex flex-wrap items-center justify-end gap-x-1 gap-y-0.5 py-1">
        {/* "A−", "A" e "A+" são símbolos, como ícones: o nome do botão vem do texto escondido.
            Um aria-label tiraria do nome o texto que aparece (WCAG 2.5.3, rótulo no nome). */}
        <fieldset aria-label="Tamanho da fonte" className="flex items-center">
          <button type="button" className={BOTAO} onClick={p.diminuirFonte} disabled={p.noMinimo}>
            <span aria-hidden="true">A−</span>
            <span className="sr-only">Diminuir o tamanho da fonte</span>
          </button>
          <button type="button" className={BOTAO} onClick={p.fontePadrao}>
            <span aria-hidden="true">A</span>
            <span className="sr-only">Tamanho padrão da fonte</span>
          </button>
          <button type="button" className={BOTAO} onClick={p.aumentarFonte} disabled={p.noMaximo}>
            <span aria-hidden="true">A+</span>
            <span className="sr-only">Aumentar o tamanho da fonte</span>
          </button>
        </fieldset>
        <span aria-hidden="true" className="mx-1 h-4 w-px bg-current opacity-40" />
        {/* No celular, rótulos curtos: a barra cabe numa linha só. */}
        <button type="button" className={BOTAO} onClick={p.alternarContraste} aria-pressed={p.altoContraste}>
          <Icone nome="contraste" className="size-4" />
          <span className="sm:hidden">Contraste</span>
          <span className="hidden sm:inline">Alto contraste</span>
        </button>
        <Link href="/acessibilidade" className={BOTAO}>
          <Icone nome="acessibilidade" className="size-4" />
          <span className="sm:hidden">Acessibilidade</span>
          <span className="hidden sm:inline">Sobre a acessibilidade</span>
        </Link>
      </div>
    </section>
  );
}
