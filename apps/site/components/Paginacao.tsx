import Link from 'next/link';
import { enderecoDaPagina, paginasVisiveis } from '@/lib/paginacao';

const LINK = 'rounded px-3 py-1 text-primaria-forte underline hover:no-underline focus:outline-2 focus:outline-offset-2';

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
    <nav aria-label="Paginação" className="mt-8 flex flex-wrap items-center gap-2">
      {pagina > 1 ? (
        <Link href={endereco(pagina - 1)} rel="prev" className={LINK}>
          Anterior
        </Link>
      ) : null}
      <ul className="flex flex-wrap items-center gap-1">
        {paginasVisiveis(pagina, totalDePaginas).map((numero, i) =>
          numero === null ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: as reticências não têm identidade; a posição basta.
            <li key={`reticencias-${i}`} aria-hidden="true" className="px-2 text-gray-700">
              …
            </li>
          ) : (
            <li key={numero}>
              {numero === pagina ? (
                <span aria-current="page" className="a11y-hc-fundo inline-block rounded bg-primaria px-3 py-1 font-semibold text-primaria-texto">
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
        </Link>
      ) : null}
    </nav>
  );
}
