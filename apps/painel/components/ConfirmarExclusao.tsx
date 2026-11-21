'use client';

import { useEffect, useRef, useState } from 'react';

interface ConfirmarExclusaoProps {
  /** Server Action que recebe o `id` e exclui. */
  acao: (formData: FormData) => Promise<void>;
  id: string;
  rotulo: string;
  /** Explica o que acontece, ex.: "A notícia sai da vitrine na hora." */
  pergunta: string;
}

/**
 * Exclusão em dois passos, sem janela do navegador: o primeiro botão mostra a
 * pergunta e leva o foco para a confirmação; "Cancelar" devolve o foco ao início.
 */
export function ConfirmarExclusao({ acao, id, rotulo, pergunta }: ConfirmarExclusaoProps) {
  const [confirmando, setConfirmando] = useState(false);
  const confirmar = useRef<HTMLButtonElement>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  const primeiraVez = useRef(true);

  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    (confirmando ? confirmar : abrir).current?.focus();
  }, [confirmando]);

  if (!confirmando) {
    return (
      <button
        ref={abrir}
        type="button"
        onClick={() => setConfirmando(true)}
        className="rounded-md border border-red-700 bg-white px-4 py-2 font-medium text-red-800 hover:bg-red-50 focus:outline-2 focus:outline-offset-2 focus:outline-red-800"
      >
        {rotulo}
      </button>
    );
  }

  return (
    <form action={acao} className="rounded-md border border-red-300 bg-red-50 p-4">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-red-900">{pergunta}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          ref={confirmar}
          type="submit"
          className="rounded-md bg-red-800 px-4 py-2 font-medium text-white hover:bg-red-900 focus:outline-2 focus:outline-offset-2 focus:outline-red-800"
        >
          Sim, excluir
        </button>
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          className="rounded-md border border-gray-500 bg-white px-4 py-2 font-medium text-gray-900 hover:bg-gray-100 focus:outline-2 focus:outline-offset-2 focus:outline-blue-800"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
