import Link from 'next/link';
import { Icone } from '@/components/Icone';

/** Título de seção com o link "ver tudo" ao lado (ou embaixo, se não couber). */
export function TituloDaSecao({ id, titulo, href, rotulo }: { id: string; titulo: string; href?: string; rotulo?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <h2 id={id} className="font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta sm:text-3xl">
        {titulo}
      </h2>
      {href && rotulo ? (
        <Link href={href} className="group inline-flex items-center gap-1.5 font-semibold text-primaria-forte decoration-1 underline-offset-4 hover:underline">
          {rotulo}
          <Icone nome="seta-direita" className="size-4 transition-transform duration-300 ease-mola group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}
