'use client';

import { BotaoCopiar } from '@/components/BotaoCopiar';

export function CodigosDeRecuperacao({ codigos }: { codigos: string[] }) {
  function baixar() {
    const texto = [
      'Códigos de recuperação do painel (Portal Legislativo)',
      'Cada código entra uma vez só, se você ficar sem o celular.',
      '',
      ...codigos,
    ].join('\n');
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'codigos-de-recuperacao.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
      <h3 className="font-semibold text-amber-900">Códigos de recuperação</h3>
      <p className="mt-1 text-sm text-amber-900">
        Guarde estes códigos em lugar seguro. Se você perder o celular, cada um permite entrar uma vez.
        Eles não aparecem de novo, mas você pode gerar novos nesta página.
      </p>
      <ol className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-sm text-tinta sm:grid-cols-3">
        {codigos.map((codigo) => (
          <li key={codigo}>{codigo}</li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={baixar}
          className="rounded-lg border border-linha-forte bg-white px-3 py-1 text-sm hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-marca"
        >
          Baixar .txt
        </button>
        <BotaoCopiar texto={codigos.join('\n')} rotulo="Copiar códigos" />
      </div>
    </div>
  );
}
