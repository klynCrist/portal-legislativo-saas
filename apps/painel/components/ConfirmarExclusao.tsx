'use client';

import { Icone } from '@portal/ui';
import { useEffect, useRef, useState } from 'react';
import { CLASSE_BOTAO, VARIANTES_DO_BOTAO } from './ui';

interface ConfirmarExclusaoProps {
  /** Server Action que recebe o `id` e exclui. */
  acao: (formData: FormData) => Promise<void>;
  id: string;
  rotulo: string;
  /** Explica o que acontece, ex.: "A notícia sai da vitrine na hora." */
  pergunta: string;
  /** Botão que confirma (ex.: "Sim, tirar da Mesa"). */
  confirmacao?: string;
  /** Outros campos ocultos (ex.: a comissão, ao tirar um membro). */
  campos?: Record<string, string>;
}

/**
 * Exclusão em dois passos, sem janela do navegador: o primeiro botão mostra a
 * pergunta e leva o foco para a confirmação; "Cancelar" devolve o foco ao início.
 */
export function ConfirmarExclusao({ acao, id, rotulo, pergunta, confirmacao = 'Sim, excluir', campos = {} }: ConfirmarExclusaoProps) {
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
        className={`${CLASSE_BOTAO} bg-white text-red-800 ring-1 ring-red-300 ring-inset hover:bg-red-50 hover:ring-red-400 focus-visible:outline-red-800`}
      >
        <Icone nome="alerta" className="size-4" />
        {rotulo}
      </button>
    );
  }

  return (
    <form
      action={acao}
      className="rounded-xl border border-red-200 bg-red-50 p-4 transition-[opacity,translate] duration-200 ease-mola starting:-translate-y-1 starting:opacity-0"
    >
      <input type="hidden" name="id" value={id} />
      {Object.entries(campos).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      <p className="flex items-start gap-2.5 text-sm text-red-900">
        <Icone nome="alerta" className="mt-0.5 size-4" />
        <span>{pergunta}</span>
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          ref={confirmar}
          type="submit"
          className={`${CLASSE_BOTAO} bg-red-700 text-white shadow-sm hover:bg-red-800 focus-visible:outline-red-800`}
        >
          {confirmacao}
        </button>
        <button type="button" onClick={() => setConfirmando(false)} className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
