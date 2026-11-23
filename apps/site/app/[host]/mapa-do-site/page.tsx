import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
import { MENU_PRINCIPAL, PAGINAS_INSTITUCIONAIS } from '@/templates/camara/v1/menu';

export const metadata: Metadata = { title: 'Mapa do site' };

const SECOES = [
  { titulo: 'Navegação', itens: MENU_PRINCIPAL },
  { titulo: 'Institucional', itens: PAGINAS_INSTITUCIONAIS },
];

export default function MapaDoSite() {
  return (
    <>
      <CabecalhoDaPagina titulo="Mapa do site" />
      <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
        {SECOES.map((secao) => (
          <section key={secao.titulo} aria-label={secao.titulo} className="grow basis-72">
            <h2 className="font-serif text-2xl font-semibold text-tinta">{secao.titulo}</h2>
            <ul className="mt-4 divide-y divide-linha border-y border-linha">
              {secao.itens.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex items-center justify-between gap-4 py-3.5 font-semibold text-primaria-forte decoration-1 underline-offset-4 hover:underline"
                  >
                    {item.rotulo}
                    <Icone nome="chevron-direita" className="size-4 text-tinta-fraca transition-transform duration-300 ease-mola group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
