'use client';

import { useCallback, useEffect, useState } from 'react';
import { CHAVE_CONTRASTE, CHAVE_ESCALA_FONTE, ESCALA_MAXIMA, ESCALA_MINIMA } from '@/lib/preferencias';

function guardar(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // Navegação privada pode bloquear o localStorage: a preferência vale só nesta página.
  }
}

function aplicarEscala(escala: number) {
  document.documentElement.setAttribute('data-a11y-escala', String(escala));
}

function aplicarContraste(alto: boolean) {
  if (alto) document.documentElement.setAttribute('data-a11y-contraste', 'alto');
  else document.documentElement.removeAttribute('data-a11y-contraste');
}

/** Tamanho da fonte e alto contraste, lembrados no navegador (o script do <head> aplica antes da pintura). */
export function usePreferenciasDeLeitura() {
  const [escala, setEscala] = useState(0);
  const [altoContraste, setAltoContraste] = useState(false);

  useEffect(() => {
    const raiz = document.documentElement;
    const salva = Number(raiz.getAttribute('data-a11y-escala') ?? 0);
    setEscala(Number.isFinite(salva) ? salva : 0);
    setAltoContraste(raiz.getAttribute('data-a11y-contraste') === 'alto');
  }, []);

  const mudarEscala = useCallback((delta: number | 'padrao') => {
    setEscala((atual) => {
      const proxima =
        delta === 'padrao' ? 0 : Math.min(ESCALA_MAXIMA, Math.max(ESCALA_MINIMA, atual + delta));
      guardar(CHAVE_ESCALA_FONTE, String(proxima));
      aplicarEscala(proxima);
      return proxima;
    });
  }, []);

  const alternarContraste = useCallback(() => {
    setAltoContraste((atual) => {
      const proximo = !atual;
      guardar(CHAVE_CONTRASTE, proximo ? 'alto' : 'normal');
      aplicarContraste(proximo);
      return proximo;
    });
  }, []);

  return {
    escala,
    altoContraste,
    noMinimo: escala <= ESCALA_MINIMA,
    noMaximo: escala >= ESCALA_MAXIMA,
    aumentarFonte: () => mudarEscala(1),
    diminuirFonte: () => mudarEscala(-1),
    fontePadrao: () => mudarEscala('padrao'),
    alternarContraste,
  };
}
