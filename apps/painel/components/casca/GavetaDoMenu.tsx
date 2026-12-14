'use client';

import { Icone } from '@portal/ui';
import { usePathname } from 'next/navigation';
import { type MouseEvent, type ReactNode, useEffect, useRef } from 'react';

/**
 * Menu do painel no celular: o botão "Menu" abre a barra lateral numa gaveta (`<dialog>`
 * modal: o foco fica dentro, Esc fecha e devolve o foco ao botão). Fecha também ao tocar
 * fora, ao escolher um link e quando a página muda.
 */
export function GavetaDoMenu({ children }: { children: ReactNode }) {
  const gaveta = useRef<HTMLDialogElement>(null);
  const caminho = usePathname();

  // biome-ignore lint/correctness/useExhaustiveDependencies: fecha a cada página nova.
  useEffect(() => {
    gaveta.current?.close();
  }, [caminho]);

  function aoClicar(evento: MouseEvent<HTMLDialogElement>) {
    const alvo = evento.target as HTMLElement;
    // O clique no fundo escurecido cai no próprio <dialog>; o conteúdo ocupa a gaveta toda.
    if (alvo === evento.currentTarget || alvo.closest('a')) gaveta.current?.close();
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          gaveta.current?.showModal();
          gaveta.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
        }}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-tinta ring-1 ring-linha-media ring-inset transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
      >
        <Icone nome="menu" className="size-5" />
        Menu
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: o teclado fecha com Esc (nativo do <dialog>) e pelo botão "Fechar menu". */}
      <dialog ref={gaveta} aria-label="Menu do painel" onClick={aoClicar} className="gaveta">
        <div className="flex h-full flex-col">
          <div className="flex justify-end px-3 pt-3">
            <button
              type="button"
              onClick={() => gaveta.current?.close()}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-tinta-suave transition-colors hover:bg-stone-100 hover:text-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
            >
              <Icone nome="fechar" className="size-4" />
              Fechar menu
            </button>
          </div>
          <div className="min-h-0 grow">{children}</div>
        </div>
      </dialog>
    </>
  );
}
