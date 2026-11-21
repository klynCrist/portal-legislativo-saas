'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const CHAVE = 'aviso-cookies-visto';

/**
 * Aviso informativo, não um gerenciador de consentimento: o portal não usa
 * cookies de rastreamento nem de publicidade, só guarda as preferências de
 * acessibilidade no próprio navegador.
 */
export function AvisoCookies() {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    try {
      setVisivel(localStorage.getItem(CHAVE) !== '1');
    } catch {
      setVisivel(true);
    }
  }, []);

  if (!visivel) return null;

  function fechar() {
    try {
      localStorage.setItem(CHAVE, '1');
    } catch {
      // Sem localStorage, o aviso fecha só nesta página.
    }
    setVisivel(false);
  }

  return (
    <section
      aria-label="Aviso de cookies"
      className="a11y-hc-fundo fixed inset-x-0 bottom-0 z-40 border-t border-gray-300 bg-white shadow-lg"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-3 px-4 py-3 sm:flex-row sm:items-center">
        <p className="flex-1 text-sm text-gray-800">
          Este portal não usa cookies de rastreamento nem de publicidade. Suas preferências de
          acessibilidade ficam guardadas só no seu navegador. Saiba mais em{' '}
          <Link href="/privacidade" className="font-semibold text-primaria-forte underline">
            Privacidade e proteção de dados
          </Link>
          .
        </p>
        <button
          type="button"
          onClick={fechar}
          className="a11y-hc-fundo rounded bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto focus:outline-2 focus:outline-offset-2"
        >
          Entendi
        </button>
      </div>
    </section>
  );
}
