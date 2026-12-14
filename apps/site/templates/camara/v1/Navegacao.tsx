'use client';

import type { GrupoPronto, ItemPronto, LinkPronto } from '@portal/db/menu';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type FocusEvent, useEffect, useRef, useState } from 'react';
import { Icone } from '@/components/Icone';

/** Link do menu e a página atual: a própria página ou uma dentro dela ("/noticias/..."). */
function ehAtual(href: string, caminho: string): boolean {
  if (href === '/') return caminho === '/';
  return caminho === href || caminho.startsWith(`${href}/`);
}

const CLASSE_DO_TOPO =
  'relative flex w-full items-center justify-between gap-3 border-t border-linha py-3 font-semibold decoration-1 underline-offset-4 hover:underline md:w-auto md:justify-start md:border-0 md:px-2.5 md:py-3.5 md:text-[1rem]';
const CLASSE_DO_ATUAL =
  'pl-3 text-tinta before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-full before:bg-destaque md:before:hidden md:after:absolute md:after:inset-x-2.5 md:after:bottom-0 md:after:h-[3px] md:after:rounded-full md:after:bg-destaque';

/** Um link do menu (do topo ou de um grupo); o de outro site leva o ícone e "(site externo)". */
function LinkDoMenu({
  link,
  caminho,
  className,
  aoEscolher,
  seta = false,
}: {
  link: LinkPronto;
  caminho: string;
  className: string;
  aoEscolher: () => void;
  /** Link do topo: no celular, a seta à direita (como uma lista de páginas). */
  seta?: boolean;
}) {
  if (link.externo) {
    return (
      <a href={link.href} rel="noopener noreferrer" onClick={aoEscolher} className={`${className} text-primaria-forte`}>
        <span className="flex items-center gap-1.5">
          {link.rotulo}
          <Icone nome="externo" className="size-4 text-tinta-fraca" />
          <span className="sr-only">(site externo)</span>
        </span>
      </a>
    );
  }
  const atual = ehAtual(link.href, caminho);
  return (
    <Link
      href={link.href}
      aria-current={atual ? 'page' : undefined}
      onClick={aoEscolher}
      className={`${className} ${atual ? 'text-tinta' : 'text-primaria-forte'}`}
      data-atual={atual || undefined}
    >
      {link.rotulo}
      {seta ? <Icone nome="chevron-direita" className="size-4 text-tinta-fraca md:hidden" /> : null}
    </Link>
  );
}

/**
 * Grupo do menu (Fase 8b): um botão que abre a lista dos links dele (padrão "disclosure":
 * `aria-expanded` e `aria-controls`, nada de `role="menu"`). No computador, a lista abre
 * embaixo do botão; no celular, dentro da gaveta.
 */
function GrupoDoMenu({
  grupo,
  caminho,
  aberto,
  alternar,
  fechar,
  aoEscolher,
}: {
  grupo: GrupoPronto;
  caminho: string;
  aberto: boolean;
  alternar: () => void;
  fechar: () => void;
  aoEscolher: () => void;
}) {
  const atual = grupo.itens.some((link) => !link.externo && ehAtual(link.href, caminho));
  // O foco saiu do grupo (Tab depois do último link, clique em outro lugar): a lista fecha.
  function aoSairDoGrupo(evento: FocusEvent<HTMLLIElement>) {
    if (aberto && !evento.currentTarget.contains(evento.relatedTarget as Node | null)) fechar();
  }
  return (
    <li className="md:relative" onBlur={aoSairDoGrupo} data-grupo-do-menu={grupo.id}>
      <button
        id={`menu-grupo-${grupo.id}`}
        type="button"
        aria-expanded={aberto}
        aria-controls={`menu-lista-${grupo.id}`}
        onClick={alternar}
        className={`${CLASSE_DO_TOPO} cursor-pointer ${atual ? CLASSE_DO_ATUAL : 'text-primaria-forte'}`}
      >
        {grupo.rotulo}
        <Icone nome="chevron-baixo" className={`size-4 transition-transform duration-200 ${aberto ? 'rotate-180' : ''}`} />
      </button>
      <ul
        id={`menu-lista-${grupo.id}`}
        hidden={!aberto}
        className="a11y-hc-fundo mb-2 ml-3 border-l-2 border-linha pl-3 md:absolute md:top-full md:left-0 md:z-40 md:mb-0 md:ml-0 md:w-max md:max-w-[min(22rem,calc(100vw-2rem))] md:min-w-[15rem] md:rounded-xl md:border md:border-linha md:bg-white md:p-2 md:shadow-lg"
      >
        {grupo.itens.map((link) => (
          <li key={link.id}>
            <LinkDoMenu
              link={link}
              caminho={caminho}
              aoEscolher={aoEscolher}
              className="relative block rounded-lg py-2.5 font-semibold decoration-1 underline-offset-4 hover:underline md:px-3 md:hover:bg-papel data-[atual]:before:absolute data-[atual]:before:inset-y-2.5 data-[atual]:before:-left-[0.9rem] data-[atual]:before:w-[3px] data-[atual]:before:rounded-full data-[atual]:before:bg-destaque md:data-[atual]:before:left-0"
            />
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * Menu principal numa barra que gruda no topo (menos com a fonte grande: ver
 * globals.css). No celular vira uma gaveta que abre pela altura. Esc fecha o grupo
 * aberto (e devolve o foco ao botão dele) ou a gaveta; clicar fora também fecha o grupo.
 */
export function Navegacao({ itens }: { itens: ItemPronto[] }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const [grupoAberto, setGrupoAberto] = useState<string | null>(null);
  const botao = useRef<HTMLButtonElement>(null);

  // Outra página: nada fica aberto.
  // biome-ignore lint/correctness/useExhaustiveDependencies: o caminho muda ao navegar, e é isso que fecha.
  useEffect(() => setGrupoAberto(null), [caminho]);

  useEffect(() => {
    if (!aberto && !grupoAberto) return;
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') return;
      if (grupoAberto) {
        document.getElementById(`menu-grupo-${grupoAberto}`)?.focus();
        setGrupoAberto(null);
        return;
      }
      setAberto(false);
      botao.current?.focus();
    }
    function aoClicar(evento: PointerEvent) {
      const alvo = evento.target instanceof Element ? evento.target : null;
      if (grupoAberto && !alvo?.closest(`[data-grupo-do-menu="${grupoAberto}"]`)) setGrupoAberto(null);
    }
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('pointerdown', aoClicar);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('pointerdown', aoClicar);
    };
  }, [aberto, grupoAberto]);

  function escolher() {
    setGrupoAberto(null);
    setAberto(false);
  }

  return (
    <nav id="menu-principal" aria-label="Menu principal" tabIndex={-1} className="barra-menu a11y-hc-fundo nao-imprimir focus:outline-none">
      <div className="container-portal">
        <button
          ref={botao}
          type="button"
          className="flex min-h-12 w-full items-center gap-2 font-semibold text-tinta md:hidden"
          aria-expanded={aberto}
          aria-controls="lista-menu-principal"
          onClick={() => setAberto(!aberto)}
        >
          <Icone nome={aberto ? 'fechar' : 'menu'} />
          {aberto ? 'Fechar menu' : 'Menu'}
        </button>
        <div className="gaveta" data-aberta={aberto}>
          <div>
            <ul
              id="lista-menu-principal"
              className="flex max-h-[calc(100dvh-4rem)] flex-col overflow-y-auto pb-3 md:max-h-none md:flex-row md:flex-wrap md:overflow-visible md:pb-0"
            >
              {itens.map((item) =>
                item.tipo === 'grupo' ? (
                  <GrupoDoMenu
                    key={item.id}
                    grupo={item}
                    caminho={caminho}
                    aberto={grupoAberto === item.id}
                    alternar={() => setGrupoAberto(grupoAberto === item.id ? null : item.id)}
                    fechar={() => setGrupoAberto(null)}
                    aoEscolher={escolher}
                  />
                ) : (
                  <li key={item.id}>
                    <LinkDoMenu
                      link={item}
                      caminho={caminho}
                      aoEscolher={escolher}
                      seta
                      className={`${CLASSE_DO_TOPO} ${!item.externo && ehAtual(item.href, caminho) ? CLASSE_DO_ATUAL : ''}`}
                    />
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </div>
    </nav>
  );
}
