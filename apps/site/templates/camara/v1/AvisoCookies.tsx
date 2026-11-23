'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const CHAVE = 'aviso-cookies-visto';
/** Duração da saída (a mesma da classe duration-250): depois dela, o aviso sai da página. */
const SAIDA_MS = 250;

/**
 * Aviso informativo, não um gerenciador de consentimento: o portal não usa
 * cookies de rastreamento nem de publicidade, só guarda as preferências de
 * acessibilidade no próprio navegador. Sobe do pé da tela e desce pelo mesmo
 * caminho ao fechar.
 */
export function AvisoCookies() {
  const [estado, setEstado] = useState<'oculto' | 'visivel' | 'saindo'>('oculto');

  useEffect(() => {
    try {
      setEstado(localStorage.getItem(CHAVE) !== '1' ? 'visivel' : 'oculto');
    } catch {
      setEstado('visivel');
    }
  }, []);

  useEffect(() => {
    if (estado !== 'saindo') return;
    const espera = window.setTimeout(() => setEstado('oculto'), SAIDA_MS);
    return () => window.clearTimeout(espera);
  }, [estado]);

  if (estado === 'oculto') return null;

  function fechar() {
    try {
      localStorage.setItem(CHAVE, '1');
    } catch {
      // Sem localStorage, o aviso fecha só nesta página.
    }
    setEstado('saindo');
  }

  return (
    <section
      aria-label="Aviso de cookies"
      data-saindo={estado === 'saindo'}
      className="a11y-hc-fundo nao-imprimir fixed inset-x-3 bottom-3 z-40 mx-auto max-w-3xl rounded-2xl border border-linha bg-white shadow-flutuante transition-[translate,opacity] duration-500 ease-mola starting:translate-y-6 starting:opacity-0 data-[saindo=true]:translate-y-6 data-[saindo=true]:opacity-0 data-[saindo=true]:duration-250 sm:bottom-5"
    >
      <div className="flex flex-col items-start gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <p className="flex-1 text-sm text-tinta-suave">
          Este portal não usa cookies de rastreamento nem de publicidade. Suas preferências de
          acessibilidade ficam guardadas só no seu navegador. Saiba mais em{' '}
          <Link href="/privacidade" className="link font-semibold">
            Privacidade e proteção de dados
          </Link>
          .
        </p>
        <button type="button" onClick={fechar} className="botao botao-primario shrink-0">
          Entendi
        </button>
      </div>
    </section>
  );
}
