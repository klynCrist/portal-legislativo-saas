'use client';

import { useActionState, useEffect, useRef } from 'react';
import { Icone } from '@/components/Icone';
import { paragrafos } from '@/lib/texto';
import { consultarManifestacaoNaVitrine, type EstadoDaConsulta, type ManifestacaoParaExibir } from '../acoes';

const ROTULO = 'block font-semibold text-tinta';
const CAMPO = 'campo mt-1.5 font-mono';

export function FormularioConsulta({ protocoloInicial }: { protocoloInicial: string }) {
  const [estado, acao, pendente] = useActionState<EstadoDaConsulta, FormData>(consultarManifestacaoNaVitrine, {});

  return (
    <>
      <form
        action={acao}
        aria-label="Consultar manifestação"
        className="cartao flex max-w-3xl flex-wrap items-end gap-4 p-5 shadow-cartao sm:p-6"
      >
        <div className="min-w-0 grow basis-60">
          <label htmlFor="protocolo" className={ROTULO}>
            Protocolo
          </label>
          <input
            key={estado.protocolo ?? protocoloInicial}
            id="protocolo"
            name="protocolo"
            defaultValue={estado.protocolo ?? protocoloInicial}
            required
            maxLength={30}
            placeholder="OUV-2026-000001"
            autoComplete="off"
            className={CAMPO}
          />
        </div>
        <div className="min-w-0 grow basis-80">
          <label htmlFor="chave" className={ROTULO}>
            Chave de consulta
          </label>
          <input
            id="chave"
            name="chave"
            required
            maxLength={64}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            className={CAMPO}
          />
        </div>
        <button type="submit" disabled={pendente} aria-busy={pendente || undefined} className="botao botao-primario">
          {pendente ? (
            <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
          ) : (
            <Icone nome="busca" className="size-4" />
          )}
          {pendente ? 'Consultando…' : 'Consultar'}
        </button>
      </form>

      {estado.erro ? (
        <p
          role="alert"
          className="a11y-hc-fundo mt-4 flex max-w-3xl items-start gap-3 rounded-xl border border-erro/30 bg-erro-fundo p-4 font-semibold text-erro-forte"
        >
          <Icone nome="alerta" className="mt-0.5" />
          <span>{estado.erro}</span>
        </p>
      ) : null}
      {estado.manifestacao ? <Resultado manifestacao={estado.manifestacao} /> : null}
    </>
  );
}

function Texto({ texto }: { texto: string }) {
  return (
    <div className="mt-2 space-y-3 text-tinta">
      {paragrafos(texto).map((paragrafo) => (
        <p key={paragrafo}>{paragrafo}</p>
      ))}
    </div>
  );
}

const LINHA = 'flex flex-wrap gap-x-6 gap-y-0.5 py-3';
const TERMO = 'w-44 shrink-0 font-semibold text-tinta';

/** Situação, prazo, a mensagem e a resposta. O foco vai para o título a cada consulta. */
function Resultado({ manifestacao: m }: { manifestacao: ManifestacaoParaExibir }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: foca a cada resultado novo.
  useEffect(() => titulo.current?.focus(), [m]);

  return (
    <section aria-labelledby="titulo-resultado" className="mt-12 max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-resultado" ref={titulo} tabIndex={-1} className="font-serif text-2xl font-semibold text-tinta focus:outline-none">
          Manifestação {m.protocolo}
        </h2>
        {/* Selo só visual: a situação está na lista logo abaixo. */}
        <span aria-hidden="true" className="selo text-primaria-forte">
          {m.situacao}
        </span>
      </div>

      {/* Rótulo e valor na mesma linha enquanto couber: com a fonte grande, um embaixo do outro. */}
      <dl className="divide-y divide-linha border-y border-linha">
        <div className={LINHA}>
          <dt className={TERMO}>Situação</dt>
          <dd className="font-semibold text-tinta">{m.situacao}</dd>
        </div>
        <div className={LINHA}>
          <dt className={TERMO}>Tipo</dt>
          <dd className="text-tinta-suave">
            {m.tipo}
            {m.anonima ? ' (sem identificação)' : ''}
          </dd>
        </div>
        <div className={LINHA}>
          <dt className={TERMO}>Recebida em</dt>
          <dd className="text-tinta-suave">{m.recebidaEm}</dd>
        </div>
        <div className={LINHA}>
          <dt className={TERMO}>Prazo da resposta</dt>
          <dd className="text-tinta-suave">
            {m.prazo}
            {m.prorrogacao ? ' (prorrogado)' : ''}
          </dd>
        </div>
      </dl>

      {m.prorrogacao ? (
        <div>
          <h3 className="font-serif text-xl font-semibold text-tinta">Prorrogação do prazo</h3>
          <p className="mt-1 text-sm text-tinta-fraca">Em {m.prorrogacao.em}.</p>
          <Texto texto={m.prorrogacao.justificativa} />
        </div>
      ) : null}

      {m.conclusao && m.resposta ? (
        <div className="cartao border-2 border-primaria-forte p-6">
          <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-tinta">
            <Icone nome={m.conclusao === 'respondida' ? 'balao' : 'documento'} className="text-primaria-forte" />
            {m.conclusao === 'respondida' ? 'Resposta da Ouvidoria' : 'Motivo do arquivamento'}
          </h3>
          {m.concluidaEm ? <p className="mt-1 text-sm text-tinta-fraca">Em {m.concluidaEm}.</p> : null}
          <Texto texto={m.resposta} />
        </div>
      ) : (
        <p className="flex items-start gap-3 rounded-xl bg-papel p-4 text-tinta-suave">
          <Icone nome="relogio" className="mt-0.5 text-tinta-fraca" />
          <span>A Ouvidoria está tratando a sua manifestação. A resposta aparece aqui até {m.prazo}.</span>
        </p>
      )}

      <div>
        <h3 className="font-serif text-xl font-semibold text-tinta">Sua manifestação</h3>
        <p className="mt-2 font-semibold text-tinta">{m.assunto}</p>
        <Texto texto={m.mensagem} />
      </div>
    </section>
  );
}
