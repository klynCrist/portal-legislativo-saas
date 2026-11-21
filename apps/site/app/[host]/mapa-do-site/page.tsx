import type { Metadata } from 'next';
import Link from 'next/link';
import { MENU_PRINCIPAL, PAGINAS_INSTITUCIONAIS } from '@/templates/camara/v1/menu';

export const metadata: Metadata = { title: 'Mapa do site' };

const SECOES = [
  { titulo: 'Navegação', itens: MENU_PRINCIPAL },
  { titulo: 'Institucional', itens: PAGINAS_INSTITUCIONAIS },
];

export default function MapaDoSite() {
  return (
    <>
      <h1 className="text-3xl font-bold">Mapa do site</h1>
      <div className="mt-6 grid gap-8 sm:grid-cols-2">
        {SECOES.map((secao) => (
          <section key={secao.titulo} aria-label={secao.titulo}>
            <h2 className="text-xl font-semibold">{secao.titulo}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {secao.itens.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-primaria-forte underline">
                    {item.rotulo}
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
