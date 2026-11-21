'use client';

import { useEffect } from 'react';

declare global {
  interface Window {
    VLibras?: { Widget: new (servico: string) => unknown };
  }
}

/** Fica no módulo: sobrevive ao efeito duplo do StrictMode e a remontagens. */
let iniciado = false;

/**
 * VLibras: widget oficial do governo federal que traduz a página para Libras
 * (LBI 13.146/2015, art. 63). O DOM do widget não pode pertencer ao React, e a
 * inicialização não pode rodar antes da hidratação (lição do portal de VG): por
 * isso o componente não renderiza nada e cria tudo no <body>, depois de hidratar.
 */
export function VLibras() {
  useEffect(() => {
    if (iniciado) return;
    iniciado = true;

    const container = document.createElement('div');
    container.setAttribute('vw', '');
    container.className = 'enabled';
    container.innerHTML =
      '<div vw-access-button class="active"></div><div vw-plugin-wrapper><div class="vw-plugin-top-wrapper"></div></div>';
    document.body.appendChild(container);

    const script = document.createElement('script');
    script.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
    script.onload = () => {
      if (window.VLibras) new window.VLibras.Widget('https://vlibras.gov.br/app');
    };
    document.body.appendChild(script);
  }, []);

  return null;
}
