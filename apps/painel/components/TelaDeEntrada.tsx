import type { ReactNode } from 'react';
import { Brasao, MarcaDaArea } from '@/components/Brasao';
import type { MarcaDoOrgao } from '@/lib/orgao';

interface TelaDeEntradaProps {
  /** Órgão conhecido (vindo do portal, convite): o brasão e o nome no topo. */
  marca?: MarcaDoOrgao | null;
  /** Nome mostrado sem marca (ex.: o órgão do convite sem configuração). */
  nome?: string;
  titulo: string;
  descricao?: ReactNode;
  /** Abaixo do cartão (ex.: "Sair", "Ir para o Super Admin"). */
  rodape?: ReactNode;
  children?: ReactNode;
}

/**
 * Telas fora das áreas com menu (login, verificação, convite, escolha do órgão, bloqueio,
 * página não encontrada): um cartão no centro, com a marca em cima.
 */
export function TelaDeEntrada({ marca, nome, titulo, descricao, rodape, children }: TelaDeEntradaProps) {
  return (
    <main
      id="conteudo"
      className="flex min-h-dvh flex-col items-center bg-papel bg-[linear-gradient(to_bottom,var(--color-marca-suave),transparent_22rem)] px-4 py-12 sm:justify-center sm:py-16"
    >
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3 px-1">
          {marca ? <Brasao marca={marca} tamanho={40} /> : <MarcaDaArea tamanho={40} />}
          <p className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold text-tinta">{marca?.nomeOficial ?? nome ?? 'Painel do portal'}</span>
            <span className="mt-0.5 block text-xs text-tinta-fraca">Painel</span>
          </p>
        </div>
        <div className="cartao p-6 shadow-cartao sm:p-8">
          <h1 className="text-xl leading-tight font-semibold tracking-[-0.015em] text-balance text-tinta">{titulo}</h1>
          {descricao ? <div className="mt-1.5 text-sm text-tinta-suave">{descricao}</div> : null}
          {children}
        </div>
        {rodape ? <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">{rodape}</div> : null}
      </div>
    </main>
  );
}
