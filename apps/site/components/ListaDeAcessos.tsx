import Link from 'next/link';
import { Icone, type NomeDoIcone } from './Icone';

export interface Acesso {
  href: string;
  rotulo: string;
  descricao: string;
  icone: NomeDoIcone;
}

/**
 * Atalhos em blocos: ícone, nome e uma linha sobre o que há lá. O bloco inteiro é
 * o link (alvo grande para o toque); lado a lado enquanto couberem.
 */
export function ListaDeAcessos({ itens }: { itens: Acesso[] }) {
  return (
    <ul className="flex flex-wrap gap-4">
      {itens.map((item, indice) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: o órgão monta a lista no construtor, e o mesmo endereço pode aparecer duas vezes.
        <li key={`${item.href}-${indice}`} className="flex grow basis-72">
          <Link href={item.href} className="cartao cartao-interativo group flex w-full items-start gap-4 p-5">
            <span
              aria-hidden="true"
              className="a11y-hc-fundo flex size-12 shrink-0 items-center justify-center rounded-xl bg-primaria/10 text-primaria-forte transition-colors duration-300 group-hover:bg-primaria group-hover:text-primaria-texto"
            >
              <Icone nome={item.icone} className="size-6" />
            </span>
            <span className="min-w-0 pt-0.5">
              <span className="flex items-center gap-1.5 font-semibold text-tinta decoration-1 underline-offset-4 group-hover:underline">
                {item.rotulo}
                {/* Link para fora do portal: o eMAG pede que isso fique claro. */}
                {item.href.startsWith('http') ? (
                  <>
                    <Icone nome="externo" className="size-4 text-tinta-fraca" />
                    <span className="sr-only">(site externo)</span>
                  </>
                ) : null}
              </span>
              {item.descricao ? <span className="mt-1 block text-sm text-tinta-fraca">{item.descricao}</span> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
