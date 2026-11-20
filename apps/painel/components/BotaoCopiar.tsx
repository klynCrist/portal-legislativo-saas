'use client';

import { useState } from 'react';

export function BotaoCopiar({ texto, rotulo = 'Copiar link' }: { texto: string; rotulo?: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={copiar}
      className="rounded-md border border-gray-500 bg-white px-3 py-1 text-sm hover:bg-gray-100 focus:outline-2 focus:outline-blue-800"
    >
      <span aria-live="polite">{copiado ? 'Copiado!' : rotulo}</span>
    </button>
  );
}
