import Link from 'next/link';
import { Brasao } from '@/components/Brasao';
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

export function Cabecalho({ marca, titulo, usuario, trocarOrgao, superAdmin }: CabecalhoProps) {
  return (
    <header className="border-b border-gray-300 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-3">
          {marca ? <Brasao marca={marca} /> : null}
          <div>
            <p className="font-semibold text-gray-900">{marca?.nomeOficial ?? titulo}</p>
            {marca && titulo ? <p className="text-sm text-gray-600">{titulo}</p> : null}
          </div>
        </div>
        <nav aria-label="Conta" className="flex flex-wrap items-center gap-4 text-sm">
          {trocarOrgao ? (
            <Link href="/selecionar-orgao" className="underline">
              Trocar órgão
            </Link>
          ) : null}
          {superAdmin ? (
            <Link href="/super-admin" className="underline">
              Super Admin
            </Link>
          ) : null}
          <Link href="/conta/seguranca" className="underline" title={usuario.email}>
            {usuario.nome}
          </Link>
          <form action={sair}>
            <button type="submit" className="underline">
              Sair
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
