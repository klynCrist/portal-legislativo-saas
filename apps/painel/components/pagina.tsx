import { Icone, type NomeDoIcone } from '@portal/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

const PALAVRAS_IGNORADAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

function iniciais(nome: string, maximo: number): string {
  return nome
    .split(/\s+/)
    .filter((palavra) => palavra && !PALAVRAS_IGNORADAS.has(palavra.toLowerCase()))
    .slice(0, maximo)
    .map((palavra) => palavra.charAt(0).toUpperCase())
    .join('');
}

const TAMANHOS = {
  pequeno: 'size-8 text-xs',
  medio: 'size-10 text-sm',
  grande: 'size-16 text-xl',
} as const;

/** Iniciais num círculo (órgão sem brasão, pessoa). Decorativas: o nome sempre aparece ao lado. */
export function Iniciais({ nome, tamanho = 'medio', pessoa = false }: { nome: string; tamanho?: keyof typeof TAMANHOS; pessoa?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${TAMANHOS[tamanho]} ${
        pessoa ? 'bg-stone-200 text-tinta' : 'bg-marca-suave font-bold tracking-wide text-marca ring-1 ring-blue-100 ring-inset'
      }`}
    >
      {iniciais(nome, pessoa ? 2 : 3)}
    </span>
  );
}

export interface Etapa {
  href: string;
  rotulo: string;
}

interface TituloDaPaginaProps {
  titulo: string;
  /** Páginas acima desta (a trilha termina na página atual, que é o título). */
  trilha?: Etapa[];
  descricao?: ReactNode;
  /** Brasão ou iniciais à esquerda do título. */
  midia?: ReactNode;
  /** Ação principal ou situação, à direita (embaixo, se não couber). */
  acao?: ReactNode;
  children?: ReactNode;
}

/** Topo de cada página: trilha, título, descrição e a ação principal. */
export function TituloDaPagina({ titulo, trilha, descricao, midia, acao, children }: TituloDaPaginaProps) {
  return (
    <div>
      {trilha ? (
        <nav aria-label="Você está aqui" className="mb-4 text-sm">
          <ol className="flex flex-wrap items-center gap-1 text-tinta-fraca">
            {trilha.map((etapa) => (
              <li key={etapa.href} className="flex items-center gap-1">
                <Link
                  href={etapa.href}
                  className="rounded underline decoration-transparent underline-offset-4 transition-colors hover:text-tinta hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
                >
                  {etapa.rotulo}
                </Link>
                <Icone nome="chevron-direita" className="size-3.5 text-linha-forte" />
              </li>
            ))}
            <li aria-current="page" className="max-w-[min(100%,36ch)] truncate font-medium text-tinta">
              {titulo}
            </li>
          </ol>
        </nav>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-0 grow basis-96 items-center gap-4">
          {midia}
          <div className="min-w-0">
            <h1 className="titulo-da-pagina">{titulo}</h1>
            {descricao ? <p className="mt-1.5 max-w-2xl text-tinta-suave">{descricao}</p> : null}
          </div>
        </div>
        {acao ? <div className="shrink-0">{acao}</div> : null}
      </div>
      {children}
    </div>
  );
}

interface CartaoProps {
  id: string;
  titulo: string;
  icone: NomeDoIcone;
  /** Algo ao lado do título (contagem, situação). */
  extra?: ReactNode;
  children: ReactNode;
}

/** Seção da página num cartão: cabeçalho com ícone e título, conteúdo embaixo. */
export function Cartao({ id, titulo, icone, extra, children }: CartaoProps) {
  return (
    <section aria-labelledby={id} className="cartao">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linha px-5 py-3.5 sm:px-6">
        <h2 id={id} className="flex items-center gap-2.5 font-semibold text-tinta">
          <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-md bg-marca-suave text-marca">
            <Icone nome={icone} className="size-4" />
          </span>
          {titulo}
        </h2>
        {extra}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}
