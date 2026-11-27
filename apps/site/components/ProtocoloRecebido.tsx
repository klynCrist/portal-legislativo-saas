'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icone } from './Icone';

interface ProtocoloRecebidoProps {
  /** Ex.: "Manifestação recebida", "Pedido recebido". */
  titulo: string;
  protocolo: string;
  chave: string;
  /** Data-limite da resposta, como o cidadão lê ("21/12/2026"). */
  prazo: string;
  /** Página de consulta (o protocolo vai no endereço; a chave, nunca). */
  consulta: { href: string; rotulo: string };
  /** E-mail que o cidadão informou: a confirmação, com a chave, segue para lá. */
  email?: string | null;
}

/**
 * Depois do envio de um formulário do cidadão (Ouvidoria, e-SIC): protocolo e chave,
 * que não aparecem de novo. O foco vai para o título, para o leitor de tela anunciar.
 */
export function ProtocoloRecebido({ titulo, protocolo, chave, prazo, consulta, email }: ProtocoloRecebidoProps) {
  const cabecalho = useRef<HTMLHeadingElement>(null);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => cabecalho.current?.focus(), []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(`Protocolo: ${protocolo}\nChave de consulta: ${chave}`);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <section aria-labelledby="titulo-recebido" className="cartao overflow-hidden">
      <div className="sobre-primaria a11y-hc-fundo flex items-center gap-4 bg-primaria px-6 py-5 text-primaria-texto">
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primaria-texto text-primaria">
          <Icone nome="check" className="size-6" />
        </span>
        <h2 id="titulo-recebido" ref={cabecalho} tabIndex={-1} className="font-serif text-2xl font-semibold focus:outline-none">
          {titulo}
        </h2>
      </div>
      <div className="p-6 sm:p-7">
        <p className="text-tinta-suave">
          Guarde o protocolo e a chave: com os dois você acompanha a resposta. <strong className="text-tinta">A chave não aparece de novo</strong> e a
          Câmara não consegue recuperá-la.
          {email ? (
            <>
              {' '}
              Uma cópia segue para <span className="break-all text-tinta">{email}</span>, e você recebe um aviso lá quando houver
              resposta.
            </>
          ) : null}
        </p>
        <dl className="mt-6 flex flex-wrap gap-4">
          <div className="grow basis-56 rounded-xl border border-linha bg-papel p-4">
            <dt className="text-sm font-semibold text-tinta-fraca">Protocolo</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tracking-wide text-tinta">{protocolo}</dd>
          </div>
          <div className="grow-[2] basis-80 rounded-xl border border-linha bg-papel p-4">
            <dt className="text-sm font-semibold text-tinta-fraca">Chave de consulta</dt>
            <dd className="mt-1 font-mono text-xl break-all text-tinta">{chave}</dd>
          </div>
          <div className="basis-full">
            <dt className="inline text-sm font-semibold text-tinta">Prazo da resposta: </dt>
            <dd className="inline text-tinta-suave">até {prazo}</dd>
          </div>
        </dl>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" onClick={copiar} className="botao botao-primario">
            <Icone nome={copiado ? 'check' : 'copiar'} className="size-4" />
            Copiar protocolo e chave
          </button>
          <Link href={`${consulta.href}?protocolo=${protocolo}`} className="botao botao-secundario">
            {consulta.rotulo}
          </Link>
        </div>
        <p role="status" className="mt-3 text-sm text-tinta-fraca">
          {copiado ? 'Protocolo e chave copiados.' : ''}
        </p>
      </div>
    </section>
  );
}
