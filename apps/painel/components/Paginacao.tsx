import Link from 'next/link';
import { CLASSE_LINK } from './ui';

interface PaginacaoProps {
  pagina: number;
  totalDePaginas: number;
  caminho: string;
  /** Filtros que a paginação mantém no endereço. */
  parametros?: Record<string, string | null | undefined>;
}

function endereco(caminho: string, numero: number, parametros: PaginacaoProps['parametros'] = {}): string {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(parametros)) if (valor) busca.set(chave, valor);
  if (numero > 1) busca.set('pagina', String(numero));
  const texto = busca.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}

/** Paginação simples das listas do painel: anterior, próxima e onde a pessoa está. */
export function Paginacao({ pagina, totalDePaginas, caminho, parametros }: PaginacaoProps) {
  if (totalDePaginas <= 1) return null;
  return (
    <nav aria-label="Paginação" className="mt-6 flex flex-wrap items-center gap-4 text-sm">
      {pagina > 1 ? (
        <Link href={endereco(caminho, pagina - 1, parametros)} rel="prev" className={CLASSE_LINK}>
          Anterior
        </Link>
      ) : null}
      <span aria-current="page">
        Página {pagina} de {totalDePaginas}
      </span>
      {pagina < totalDePaginas ? (
        <Link href={endereco(caminho, pagina + 1, parametros)} rel="next" className={CLASSE_LINK}>
          Próxima
        </Link>
      ) : null}
    </nav>
  );
}
