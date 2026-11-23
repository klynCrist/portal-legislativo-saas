import { Icone } from '@portal/ui';
import Link from 'next/link';
import { Brasao } from '@/components/Brasao';
import { Iniciais } from '@/components/pagina';
import { sair } from '@/lib/acoes-sessao';
import type { MarcaDoOrgao } from '@/lib/orgao';

interface CabecalhoProps {
  /** Órgão ativo (white-label). Sem ele, mostra o `titulo`. */
  marca?: MarcaDoOrgao | null;
  titulo?: string;
  usuario: { nome: string; email: string };
  trocarOrgao?: boolean;
  superAdmin?: boolean;
}

const ACAO_DA_CONTA =
  'inline-flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-tinta-suave transition-colors hover:bg-papel hover:text-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca';

/** Topo do painel: o órgão ativo (brasão e nome) e a conta. As seções vêm na barra logo abaixo. */
export function Cabecalho({ marca, titulo, usuario, trocarOrgao, superAdmin }: CabecalhoProps) {
  return (
    <header className="border-b border-linha bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {marca ? (
            <Brasao marca={marca} />
          ) : (
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-marca text-white shadow-sm">
              <Icone nome="camara" className="size-5" />
            </span>
          )}
          <div className="min-w-0 leading-tight">
            <p className="truncate font-semibold text-tinta">{marca?.nomeOficial ?? titulo}</p>
            {marca && titulo ? <p className="mt-0.5 text-xs text-tinta-fraca">{titulo}</p> : null}
          </div>
        </div>
        <nav aria-label="Conta" className="flex flex-wrap items-center gap-1">
          {trocarOrgao ? (
            <Link href="/selecionar-orgao" className={ACAO_DA_CONTA}>
              <Icone nome="camara" className="size-4" />
              Trocar órgão
            </Link>
          ) : null}
          {superAdmin ? (
            <Link href="/super-admin" className={ACAO_DA_CONTA}>
              <Icone nome="escudo" className="size-4" />
              Super Admin
            </Link>
          ) : null}
          <Link href="/conta/seguranca" className={ACAO_DA_CONTA} title={usuario.email}>
            <Iniciais nome={usuario.nome} tamanho="pequeno" pessoa />
            <span className="max-w-[12rem] truncate">{usuario.nome}</span>
          </Link>
          <form action={sair}>
            <button type="submit" className={ACAO_DA_CONTA}>
              <Icone nome="sair" className="size-4" />
              Sair
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
