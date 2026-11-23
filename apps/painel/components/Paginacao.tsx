import { Icone } from '@portal/ui';
import Link from 'next/link';
import { CLASSE_BOTAO, VARIANTES_DO_BOTAO } from './ui';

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

const BOTAO = `${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario} min-h-10 py-2`;

/** Paginação simples das listas do painel: anterior, próxima e onde a pessoa está. */
export function Paginacao({ pagina, totalDePaginas, caminho, parametros }: PaginacaoProps) {
  if (totalDePaginas <= 1) return null;
  return (
    <nav aria-label="Paginação" className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
      {pagina > 1 ? (
        <Link href={endereco(caminho, pagina - 1, parametros)} rel="prev" className={BOTAO}>
          <Icone nome="chevron-esquerda" className="size-4" />
          Anterior
        </Link>
      ) : (
        <span />
      )}
      <span aria-current="page" className="text-tinta-suave tabular-nums">
        Página {pagina} de {totalDePaginas}
      </span>
      {pagina < totalDePaginas ? (
        <Link href={endereco(caminho, pagina + 1, parametros)} rel="next" className={BOTAO}>
          Próxima
          <Icone nome="chevron-direita" className="size-4" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
