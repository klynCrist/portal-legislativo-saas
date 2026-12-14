'use client';

import { type ReactNode, useState } from 'react';
import { Icone } from '@/components/Icone';
import { FundoDaFaixa } from './FundoDaFaixa';

interface PlayerDoVideoProps {
  titulo: string;
  /** Moldura do YouTube sem cookies (youtube-nocookie), com o vídeo tocando. */
  moldura: string;
  /** O vídeo no YouTube, para quem prefere (ou está sem JavaScript). */
  assistir: string;
  /** Capa da biblioteca, já desenhada no servidor (com a descrição); sem ela, um cartão com o título. */
  capa: ReactNode;
}

/**
 * Nada do YouTube carrega antes do clique: a página mostra a capa (ou um cartão) e o
 * botão; só ao tocar entra a moldura do vídeo. Assim o portal cumpre o aviso de que não
 * usa rastreamento, e quem não quiser assistir não manda dados ao YouTube.
 */
export function PlayerDoVideo({ titulo, moldura, assistir, capa }: PlayerDoVideoProps) {
  const [tocando, setTocando] = useState(false);

  return (
    <div>
      <div className="a11y-hc-fundo relative isolate aspect-video overflow-hidden rounded-[1.75rem] bg-primaria">
        {capa || tocando ? null : <FundoDaFaixa fundo="padrao" className="inset-0" />}
        {tocando ? (
          <iframe
            src={moldura}
            title={`${titulo} (vídeo do YouTube)`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full"
          />
        ) : (
          <>
            {capa ?? (
              <p
                aria-hidden="true"
                className="absolute inset-0 flex items-end p-6 font-serif text-2xl leading-tight font-semibold text-primaria-texto sm:p-10 sm:text-3xl"
              >
                {titulo}
              </p>
            )}
            <button
              type="button"
              onClick={() => setTocando(true)}
              className="group absolute inset-0 flex items-center justify-center focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-white"
            >
              <span className="a11y-hc-fundo inline-flex items-center gap-2.5 rounded-full bg-white px-6 py-3.5 font-semibold text-tinta shadow-flutuante transition-transform duration-300 ease-mola group-hover:scale-105">
                <Icone nome="transmissao" className="size-5 text-primaria-forte" />
                Assistir ao vídeo
                <span className="sr-only">: {titulo}</span>
              </span>
            </button>
          </>
        )}
      </div>
      <p className="mt-3 text-sm text-tinta-suave">
        Ao assistir, o vídeo é carregado do YouTube.{' '}
        <a href={assistir} className="link">
          Assistir no YouTube
          <Icone nome="externo" className="ml-1 inline size-3.5 align-baseline" />
          <span className="sr-only"> (site externo)</span>
        </a>
      </p>
    </div>
  );
}
