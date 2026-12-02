'use client';

import { useActionState, useEffect, useRef } from 'react';
import { Icone } from '@/components/Icone';
import { paragrafos } from '@/lib/texto';
import { consultarSolicitacaoNaVitrine, type EstadoDaConsultaDaSolicitacao, type SolicitacaoParaExibir } from '../acoes';

const ROTULO = 'block font-semibold text-tinta';
const CAMPO = 'campo mt-1.5 font-mono';

export function FormularioConsultaDaSolicitacao({ protocoloInicial }: { protocoloInicial: string }) {
  const [estado, acao, pendente] = useActionState<EstadoDaConsultaDaSolicitacao, FormData>(consultarSolicitacaoNaVitrine, {});

  return (
    <>
      <form
        action={acao}
        aria-label="Consultar solicitação"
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
            placeholder="LGPD-2026-000001"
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
      {estado.solicitacao ? <Resultado solicitacao={estado.solicitacao} /> : null}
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

/** Situação, prazo, o pedido e a resposta. O foco vai para o título a cada consulta. */
function Resultado({ solicitacao: s }: { solicitacao: SolicitacaoParaExibir }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: foca a cada resultado novo.
  useEffect(() => titulo.current?.focus(), [s]);

  return (
    <section aria-labelledby="titulo-resultado" className="mt-12 max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-resultado" ref={titulo} tabIndex={-1} className="font-serif text-2xl font-semibold text-tinta focus:outline-none">
          Solicitação {s.protocolo}
        </h2>
        {/* Selo só visual: a situação está na lista logo abaixo. */}
        <span aria-hidden="true" className="selo text-primaria-forte">
          {s.situacao}
        </span>
      </div>

      {/* Rótulo e valor na mesma linha enquanto couber: com a fonte grande, um embaixo do outro. */}
      <dl className="divide-y divide-linha border-y border-linha">
        <div className={LINHA}>
          <dt className={TERMO}>Situação</dt>
          <dd className="font-semibold text-tinta">{s.situacao}</dd>
        </div>
        <div className={LINHA}>
          <dt className={TERMO}>Pedido</dt>
          <dd className="text-tinta-suave">{s.direito}</dd>
        </div>
        <div className={LINHA}>
          <dt className={TERMO}>Recebida em</dt>
          <dd className="text-tinta-suave">{s.recebidaEm}</dd>
        </div>
        <div className={LINHA}>
          <dt className={TERMO}>Prazo da resposta</dt>
          <dd className="text-tinta-suave">{s.prazo}</dd>
        </div>
      </dl>

      {s.respondida && s.resposta ? (
        <div className="cartao border-2 border-primaria-forte p-6">
          <p className="text-sm font-semibold tracking-wide text-primaria-forte uppercase">Resposta da Câmara</p>
          {s.decisao ? <h3 className="mt-1 font-serif text-xl font-semibold text-tinta">{s.decisao}</h3> : null}
          {s.respondidaEm ? <p className="mt-1 text-sm text-tinta-fraca">Em {s.respondidaEm}.</p> : null}
          <Texto texto={s.resposta} />
          {s.anexo ? (
            <p className="mt-4">
              <a href={s.anexo.href} className="link inline-flex items-center gap-2 font-semibold">
                <Icone nome="download" className="size-4" />
                Baixar o documento anexado
              </a>
              {s.anexo.descricao ? <span className="text-sm text-tinta-fraca"> ({s.anexo.descricao})</span> : null}
            </p>
          ) : null}
          <p className="mt-5 border-t border-linha pt-4 text-sm text-tinta-suave">
            Se não concordar com a resposta, você pode peticionar à Autoridade Nacional de Proteção de Dados (ANPD), pelo site
            gov.br/anpd (Lei 13.709/2018, art. 18, § 1º).
          </p>
        </div>
      ) : (
        <p className="flex items-start gap-3 rounded-xl bg-papel p-4 text-tinta-suave">
          <Icone nome="relogio" className="mt-0.5 text-tinta-fraca" />
          <span>A equipe está tratando a sua solicitação. A resposta aparece aqui até {s.prazo}.</span>
        </p>
      )}

      <div>
        <h3 className="font-serif text-xl font-semibold text-tinta">Sua solicitação</h3>
        <Texto texto={s.descricao} />
      </div>
    </section>
  );
}
