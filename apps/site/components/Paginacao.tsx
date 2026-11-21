import Link from 'next/link';

const LINK = 'rounded px-3 py-1 text-primaria-forte underline hover:no-underline focus:outline-2 focus:outline-offset-2';

export function Paginacao({ pagina, totalDePaginas, caminho }: { pagina: number; totalDePaginas: number; caminho: string }) {
  if (totalDePaginas <= 1) return null;
  const endereco = (numero: number) => (numero === 1 ? caminho : `${caminho}?pagina=${numero}`);

  return (
    <nav aria-label="Paginação" className="mt-8 flex flex-wrap items-center gap-2">
      {pagina > 1 ? (
        <Link href={endereco(pagina - 1)} rel="prev" className={LINK}>
          Anterior
        </Link>
      ) : null}
      <ul className="flex flex-wrap gap-1">
        {Array.from({ length: totalDePaginas }, (_, i) => i + 1).map((numero) => (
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
        ))}
      </ul>
      {pagina < totalDePaginas ? (
        <Link href={endereco(pagina + 1)} rel="next" className={LINK}>
          Próxima
        </Link>
      ) : null}
    </nav>
  );
}
