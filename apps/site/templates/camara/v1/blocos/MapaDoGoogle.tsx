'use client';

import { useState } from 'react';
import { Icone } from '@/components/Icone';

interface MapaDoGoogleProps {
  /** Moldura do Google Maps, carregada só depois do clique. */
  moldura: string;
  /** Nome do mapa para o leitor de tela (ex.: "Mapa com a localização da Câmara…"). */
  titulo: string;
}

/**
 * Nada do Google carrega antes do clique: o Google registra quem vê o mapa, e o portal
 * promete no aviso de cookies que não há rastreamento. Ao tocar em "Mostrar o mapa", entra
 * a moldura; os links ao lado (rota, abrir no Google Maps) funcionam sem ela.
 */
export function MapaDoGoogle({ moldura, titulo }: MapaDoGoogleProps) {
  const [mostrando, setMostrando] = useState(false);

  return (
    <div>
      <div className="a11y-hc-fundo relative aspect-[4/3] overflow-hidden rounded-2xl border border-linha bg-papel sm:aspect-video">
        {mostrando ? (
          <iframe
            src={moldura}
            title={titulo}
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setMostrando(true)}
            className="group absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-primaria-forte"
          >
            <span aria-hidden="true" className="a11y-hc-fundo flex size-16 items-center justify-center rounded-full bg-primaria/10 text-primaria-forte">
              <Icone nome="mapa" className="size-8" />
            </span>
            <span className="a11y-hc-fundo inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-tinta shadow-flutuante transition-transform duration-300 ease-mola group-hover:scale-105">
              Mostrar o mapa
              <span className="sr-only"> ({titulo})</span>
            </span>
          </button>
        )}
      </div>
      {mostrando ? null : <p className="mt-3 text-sm text-tinta-suave">Ao mostrar, o mapa é carregado do Google Maps.</p>}
    </div>
  );
}
