'use client';

import { Icone } from '@portal/ui';
import { useEffect, useState } from 'react';

/** Copia um texto (link de convite, códigos) e confirma no próprio botão por dois segundos. */
export function BotaoCopiar({ texto, rotulo = 'Copiar link' }: { texto: string; rotulo?: string }) {
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return;
    const espera = window.setTimeout(() => setCopiado(false), 2000);
    return () => window.clearTimeout(espera);
  }, [copiado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copiar}
      className="movel inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-tinta ring-1 ring-linha-forte ring-inset transition-[transform,box-shadow] duration-150 hover:ring-tinta-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca active:scale-[0.97]"
    >
      <Icone nome={copiado ? 'check' : 'copiar'} className={`size-4 ${copiado ? 'text-green-700' : 'text-tinta-fraca'}`} />
      <span aria-live="polite">{copiado ? 'Copiado!' : rotulo}</span>
    </button>
  );
}
