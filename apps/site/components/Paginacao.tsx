import Link from 'next/link';
import { enderecoDaPagina, paginasVisiveis } from '@/lib/paginacao';
import { Icone } from './Icone';

const ALVO = 'inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl px-3 font-semibold tabular-nums';
const LINK = `${ALVO} text-primaria-forte decoration-1 underline-offset-4 transition-colors hover:bg-papel hover:underline`;

interface PaginacaoProps {
  pagina: number;
  totalDePaginas: number;
  caminho: string;
  /** Filtros e busca que a paginação mantém no endereço. */
  parametros?: Record<string, string | null | undefined>;
}

export function Paginacao({ pagina, totalDePaginas, caminho, parametros }: PaginacaoProps) {
  if (totalDePaginas <= 1) return null;
  const endereco = (numero: number) => enderecoDaPagina(caminho, numero, parametros);

  return (
    <nav aria-label="Paginação" className="nao-imprimir mt-10 flex flex-wrap items-center justify-center gap-2 border-t border-linha pt-8">
      {pagina > 1 ? (
        <Link href={endereco(pagina - 1)} rel="prev" className={LINK}>
          <Icone nome="chevron-esquerda" className="size-4" />
          Anterior
        </Link>
      ) : null}
      <ul className="flex flex-wrap items-center gap-1">
        {paginasVisiveis(pagina, totalDePaginas).map((numero, i) =>
          numero === null ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: as reticências não têm identidade; a posição basta.
            <li key={`reticencias-${i}`} aria-hidden="true" className="px-1 text-tinta-fraca">
              …
            </li>
          ) : (
            <li key={numero}>
              {numero === pagina ? (
                <span aria-current="page" className={`a11y-hc-fundo ${ALVO} bg-primaria text-primaria-texto`}>
                  <span className="sr-only">Página </span>
                  {numero}
                </span>
              ) : (
                <Link href={endereco(numero)} className={LINK}>
                  <span className="sr-only">Página </span>
                  {numero}
                </Link>
              )}
            </li>
          ),
        )}
      </ul>
      {pagina < totalDePaginas ? (
        <Link href={endereco(pagina + 1)} rel="next" className={LINK}>
          Próxima
          <Icone nome="chevron-direita" className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}
