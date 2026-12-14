import { Icone } from '@portal/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Iniciais } from '@/components/pagina';
import { sair } from '@/lib/acoes-sessao';
import { GavetaDoMenu } from './GavetaDoMenu';
import { type GrupoDoMenu, MenuLateral } from './MenuLateral';

export interface MarcaDaCasca {
  nome: string;
  subtitulo: string;
  /** Brasão do órgão ou o ícone da área. Decorativo: o nome aparece ao lado. */
  midia: ReactNode;
  href: string;
}

export interface AtalhoDaConta {
  href: string;
  rotulo: string;
  icone: 'camara' | 'escudo' | 'externo';
  /** Link para outro site (o portal): abre na mesma aba, com o aviso no texto. */
  externo?: boolean;
}

interface CascaProps {
  marca: MarcaDaCasca;
  grupos: GrupoDoMenu[];
  /** Nome da navegação para o leitor de tela (ex.: "Seções do painel"). */
  rotuloDoMenu: string;
  usuario: { nome: string; email: string };
  atalhos?: AtalhoDaConta[];
  /** Faixa logo acima do conteúdo (ex.: contrato suspenso). */
  aviso?: ReactNode;
  children: ReactNode;
}

const ACAO_DA_CONTA =
  'flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium lg:min-h-8 lg:py-1 text-tinta-suave transition-colors hover:bg-stone-100 hover:text-tinta focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca';

function Marca({ marca }: { marca: MarcaDaCasca }) {
  return (
    <Link
      href={marca.href}
      className="flex min-w-0 items-center gap-3 rounded-xl p-1 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
    >
      {marca.midia}
      <span className="min-w-0 leading-tight">
        <span className="line-clamp-2 text-sm font-semibold text-tinta">{marca.nome}</span>
        <span className="mt-0.5 block text-xs text-tinta-fraca">{marca.subtitulo}</span>
      </span>
    </Link>
  );
}

/** Conteúdo da barra lateral: marca, seções e conta. O mesmo no computador e na gaveta do celular. */
function ConteudoLateral({ marca, grupos, rotuloDoMenu, usuario, atalhos = [] }: Omit<CascaProps, 'children' | 'aviso'>) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-3 pt-3 pb-2">
        <Marca marca={marca} />
      </div>
      <div className="min-h-0 grow overflow-y-auto px-3 pt-2 pb-4 [scrollbar-width:thin]">
        <MenuLateral grupos={grupos} rotulo={rotuloDoMenu} />
      </div>
      <nav aria-label="Conta" className="border-t border-linha px-3 py-2">
        <ul className="space-y-0.5">
          {atalhos.map((atalho) => (
            <li key={atalho.href}>
              {atalho.externo ? (
                <a href={atalho.href} className={ACAO_DA_CONTA}>
                  <Icone nome={atalho.icone} className="size-[1.125rem] text-tinta-fraca" />
                  {atalho.rotulo}
                  <span className="sr-only"> (site externo)</span>
                </a>
              ) : (
                <Link href={atalho.href} className={ACAO_DA_CONTA}>
                  <Icone nome={atalho.icone} className="size-[1.125rem] text-tinta-fraca" />
                  {atalho.rotulo}
                </Link>
              )}
            </li>
          ))}
          <li className="flex items-center gap-1 pt-1">
            <Link
              href="/conta/seguranca"
              title={usuario.email}
              className="flex min-h-11 min-w-0 grow items-center gap-3 rounded-lg px-2 py-1 lg:min-h-10 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca"
            >
              <Iniciais nome={usuario.nome} tamanho="pequeno" pessoa />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold text-tinta">{usuario.nome}</span>
                <span className="block truncate text-xs text-tinta-fraca">Minha conta</span>
              </span>
            </Link>
            <form action={sair}>
              <button
                type="submit"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-tinta-suave transition-colors hover:bg-stone-100 hover:text-tinta focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca"
              >
                <Icone nome="sair" className="size-4" />
                Sair
              </button>
            </form>
          </li>
        </ul>
      </nav>
    </div>
  );
}

/**
 * Estrutura das áreas logadas (Painel do Órgão e Super Admin): barra lateral fixa no
 * computador e, no celular, uma barra no topo com o botão que abre o mesmo menu numa gaveta.
 */
export function Casca({ aviso, children, ...lateral }: CascaProps) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="hidden border-r border-linha bg-white lg:block">
        <div className="sticky top-0 h-dvh">
          <ConteudoLateral {...lateral} />
        </div>
      </div>

      <div className="min-w-0">
        <header className="material sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-linha bg-white/85 px-4 py-2 backdrop-blur-xl backdrop-saturate-150 sm:px-6 lg:hidden">
          <div className="min-w-0 [&_.line-clamp-2]:line-clamp-1">
            <Marca marca={lateral.marca} />
          </div>
          <GavetaDoMenu>
            <ConteudoLateral {...lateral} />
          </GavetaDoMenu>
        </header>
        {aviso}
        <main id="conteudo" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
