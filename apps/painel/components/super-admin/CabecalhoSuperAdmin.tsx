import { Icone } from '@portal/ui';
import Link from 'next/link';
import { sair } from '@/lib/acoes-sessao';
import { Iniciais } from './pagina';
import { NavegacaoSuperAdmin } from './NavegacaoSuperAdmin';

const ACAO_DA_CONTA =
  'inline-flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-tinta-suave transition-colors hover:bg-papel hover:text-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca';

/**
 * Barra do Super Admin: marca, áreas e conta. Translúcida e grudada no topo (o
 * conteúdo passa por baixo); com transparência reduzida no sistema, fica sólida.
 */
export function CabecalhoSuperAdmin({ usuario }: { usuario: { nome: string; email: string } }) {
  return (
    <header className="material sticky top-0 z-30 border-b border-linha bg-white/85 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Link
          href="/super-admin"
          className="flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marca"
        >
          <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-xl bg-marca text-white shadow-sm">
            <Icone nome="camara" className="size-5" />
          </span>
          <span className="leading-tight">
            <span className="block font-semibold text-tinta">Super Admin</span>
            <span className="block text-xs text-tinta-fraca">Equipe WWS</span>
          </span>
        </Link>

        <NavegacaoSuperAdmin />

        <nav aria-label="Conta" className="ml-auto flex items-center gap-1">
          <Link href="/conta/seguranca" title={usuario.email} className={ACAO_DA_CONTA}>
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
