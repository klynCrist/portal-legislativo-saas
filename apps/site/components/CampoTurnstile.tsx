'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (elemento: HTMLElement, opcoes: { sitekey: string; language?: string }) => string;
      remove: (id: string) => void;
    };
  }
}

/**
 * Widget do Turnstile (anti-robô da Cloudflare), renderizado explicitamente: funciona
 * também depois de navegar sem recarregar. Põe no formulário o campo
 * `cf-turnstile-response`, que a Server Action confere. Sem chave, não aparece.
 */
export function CampoTurnstile({ chave }: { chave: string | null }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    if (!chave || !pronto || !caixa.current || !window.turnstile) return;
    const id = window.turnstile.render(caixa.current, { sitekey: chave, language: 'pt-br' });
    return () => window.turnstile?.remove(id);
  }, [chave, pronto]);

  if (!chave) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setPronto(true)} />
      <div ref={caixa} />
    </>
  );
}
