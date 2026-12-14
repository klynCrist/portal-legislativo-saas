import { Icone } from '@portal/ui';
import Link from 'next/link';
import { MarcaDaArea } from '@/components/Brasao';
import { sair } from '@/lib/acoes-sessao';

interface CabecalhoProps {
  titulo: string;
  usuario: { nome: string; email: string };
  superAdmin?: boolean;
}

const ACAO_DA_CONTA =
  'inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-tinta-suave transition-colors hover:bg-stone-100 hover:text-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca';

/** Topo das áreas sem barra lateral (Minha conta): a área, a volta ao painel e a saída. */
export function Cabecalho({ titulo, usuario, superAdmin }: CabecalhoProps) {
  return (
    <header className="material sticky top-0 z-30 border-b border-linha bg-white/85 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <MarcaDaArea icone="escudo" tamanho={34} />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold text-tinta">{titulo}</p>
            <p className="mt-0.5 truncate text-xs text-tinta-fraca">{usuario.email}</p>
          </div>
        </div>
        <nav aria-label="Conta" className="flex flex-wrap items-center gap-1">
          <Link href="/" className={ACAO_DA_CONTA}>
            <Icone nome="seta-esquerda" className="size-4" />
            Voltar ao painel
          </Link>
          {superAdmin ? (
            <Link href="/super-admin" className={ACAO_DA_CONTA}>
              <Icone nome="escudo" className="size-4" />
              Super Admin
            </Link>
          ) : null}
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
