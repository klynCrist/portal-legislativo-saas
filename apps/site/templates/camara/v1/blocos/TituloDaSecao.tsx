import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icone } from '@/components/Icone';

interface TituloDaSecaoProps {
  id: string;
  titulo: string;
  href?: string;
  rotulo?: string;
  /** Controles ao lado do link (ex.: os botões do carrossel). */
  acoes?: ReactNode;
}

/** Título de seção com o link "ver tudo" ao lado (ou embaixo, se não couber). */
export function TituloDaSecao({ id, titulo, href, rotulo, acoes }: TituloDaSecaoProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <h2 id={id} className="font-serif text-3xl font-semibold tracking-[-0.015em] text-tinta sm:text-4xl">
        {titulo}
      </h2>
      {(href && rotulo) || acoes ? (
        <div className="flex flex-wrap items-center gap-3">
          {href && rotulo ? (
            <Link
              href={href}
              className="group inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold text-primaria-forte ring-1 ring-linha-media transition-[box-shadow,background-color] duration-200 ring-inset hover:bg-primaria/5 hover:ring-primaria-forte"
            >
              {rotulo}
              <Icone nome="seta-direita" className="size-4 transition-transform duration-300 ease-mola group-hover:translate-x-0.5" />
            </Link>
          ) : null}
          {acoes}
        </div>
      ) : null}
    </div>
  );
}
