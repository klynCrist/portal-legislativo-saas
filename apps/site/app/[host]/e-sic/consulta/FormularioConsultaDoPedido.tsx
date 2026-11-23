'use client';

import { useActionState, useEffect, useRef } from 'react';
import { Icone } from '@/components/Icone';
import { AvisoDeErro, ErroDoCampo } from '@/components/MensagensDoFormulario';
import { paragrafos } from '@/lib/texto';
import {
  type AnexoParaExibir,
  consultarPedidoNaVitrine,
  type EstadoDaConsultaDoPedido,
  type PedidoParaExibir,
  recorrerNaVitrine,
} from '../acoes';

const ROTULO = 'block font-semibold text-tinta';
const CAMPO = 'campo mt-1.5 font-mono';

/**
 * Consulta e recurso no mesmo estado: o recurso devolve o pedido atualizado. A chave
 * digitada fica só na memória da página, para o recurso (nunca no endereço).
 */
export function FormularioConsultaDoPedido({ protocoloInicial }: { protocoloInicial: string }) {
  const chave = useRef('');
  const [estado, executar, pendente] = useActionState<EstadoDaConsultaDoPedido, FormData>(async (anterior, formData) => {
    if (formData.get('operacao') === 'recorrer') return recorrerNaVitrine(anterior, formData);
    chave.current = String(formData.get('chave') ?? '');
    return consultarPedidoNaVitrine(anterior, formData);
  }, {});

  return (
    <>
      <form action={executar} aria-label="Consultar pedido" className="cartao flex max-w-3xl flex-wrap items-end gap-4 p-5 shadow-cartao sm:p-6">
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
            placeholder="SIC-2026-000001"
            autoComplete="off"
            className={CAMPO}
          />
        </div>
        <div className="min-w-0 grow basis-80">
          <label htmlFor="chave" className={ROTULO}>
            Chave de consulta
          </label>
          <input id="chave" name="chave" required maxLength={64} autoComplete="off" spellCheck={false} autoCapitalize="none" className={CAMPO} />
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
        <div className="mt-4 max-w-3xl">
          <AvisoDeErro>{estado.erro}</AvisoDeErro>
        </div>
      ) : null}
      {estado.pedido ? (
        <Resultado pedido={estado.pedido} estado={estado} chave={chave.current} executar={executar} pendente={pendente} />
      ) : null}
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

function Anexo({ anexo }: { anexo: AnexoParaExibir | null }) {
  if (!anexo) return null;
  return (
    <p className="mt-4">
      <a href={anexo.href} className="link inline-flex items-center gap-2 font-semibold">
        <Icone nome="download" className="size-4" />
        Baixar o documento anexado
        {anexo.descricao ? <span className="font-normal text-tinta-fraca">({anexo.descricao})</span> : null}
      </a>
    </p>
  );
}

const LINHA = 'flex flex-wrap gap-x-6 gap-y-0.5 py-3';
const TERMO = 'w-48 shrink-0 font-semibold text-tinta';

interface ResultadoProps {
  pedido: PedidoParaExibir;
  estado: EstadoDaConsultaDoPedido;
  chave: string;
  executar: (formData: FormData) => void;
  pendente: boolean;
}

/** Situação, prazos, a resposta e o recurso. O foco vai para o título a cada resultado novo. */
function Resultado({ pedido: p, estado, chave, executar, pendente }: ResultadoProps) {
  const titulo = useRef<HTMLHeadingElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: foca a cada resultado novo.
  useEffect(() => titulo.current?.focus(), [p]);

  return (
    <section aria-labelledby="titulo-resultado" className="mt-12 max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-resultado" ref={titulo} tabIndex={-1} className="font-serif text-2xl font-semibold text-tinta focus:outline-none">
          Pedido {p.protocolo}
        </h2>
        {/* Selo só visual: a situação está na lista logo abaixo. */}
        <span aria-hidden="true" className="selo text-primaria-forte">
          {p.situacao}
        </span>
      </div>

      {estado.recursoEnviado ? (
        <p role="status" className="a11y-hc-fundo flex items-start gap-3 rounded-xl bg-papel p-4 font-semibold text-tinta">
          <Icone nome="check" className="mt-0.5 text-primaria-forte" />
          <span>Recurso enviado. A autoridade superior decide até {p.recurso?.prazo}.</span>
        </p>
      ) : null}

      {/* Rótulo e valor na mesma linha enquanto couber: com a fonte grande, um embaixo do outro. */}
      <dl className="divide-y divide-linha border-y border-linha">
        <div className={LINHA}>
          <dt className={TERMO}>Situação</dt>
          <dd className="font-semibold text-tinta">{p.situacao}</dd>
        </div>
        <div className={LINHA}>
          <dt className={TERMO}>Recebido em</dt>
          <dd className="text-tinta-suave">{p.recebidoEm}</dd>
        </div>
        <div className={LINHA}>
          <dt className={TERMO}>Prazo da resposta</dt>
          <dd className="text-tinta-suave">
            {p.prazo}
            {p.prorrogacao ? ' (prorrogado)' : ''}
          </dd>
        </div>
        {p.respondidoEm ? (
          <div className={LINHA}>
            <dt className={TERMO}>Respondido em</dt>
            <dd className="text-tinta-suave">{p.respondidoEm}</dd>
          </div>
        ) : null}
      </dl>

      {p.prorrogacao ? (
        <div>
          <h3 className="font-serif text-xl font-semibold text-tinta">Prorrogação do prazo</h3>
          <p className="mt-1 text-sm text-tinta-fraca">Em {p.prorrogacao.em}.</p>
          <Texto texto={p.prorrogacao.justificativa} />
        </div>
      ) : null}

      {p.respondido && p.resposta ? (
        <div className="cartao border-2 border-primaria-forte p-6">
          <p className="rotulo text-primaria-forte">Resposta da Câmara</p>
          <h3 className="mt-1 font-serif text-xl font-semibold text-tinta">{p.decisao}</h3>
          <Texto texto={p.resposta} />
          <Anexo anexo={p.anexo} />
        </div>
      ) : (
        <p className="flex items-start gap-3 rounded-xl bg-papel p-4 text-tinta-suave">
          <Icone nome="relogio" className="mt-0.5 text-tinta-fraca" />
          <span>A Câmara está tratando o seu pedido. A resposta aparece aqui até {p.prazo}.</span>
        </p>
      )}

      {p.recurso ? (
        <div className="cartao p-6">
          <h3 className="font-serif text-xl font-semibold text-tinta">Recurso</h3>
          <p className="mt-1 text-sm text-tinta-fraca">
            Enviado em {p.recurso.recebidoEm}. Decisão da autoridade superior até {p.recurso.prazo}.
          </p>
          <h4 className="mt-4 font-semibold text-tinta">Suas razões</h4>
          <Texto texto={p.recurso.razoes} />
          {p.recurso.decisao && p.recurso.resposta ? (
            <div className="mt-6 border-t border-linha pt-5">
              <p className="rotulo text-primaria-forte">Decisão do recurso</p>
              <h4 className="mt-1 font-serif text-lg font-semibold text-tinta">{p.recurso.decisao}</h4>
              {p.recurso.respondidoEm ? <p className="mt-1 text-sm text-tinta-fraca">Em {p.recurso.respondidoEm}.</p> : null}
              <Texto texto={p.recurso.resposta} />
              <Anexo anexo={p.recurso.anexo} />
            </div>
          ) : (
            <p className="mt-4 flex items-start gap-3 rounded-xl bg-papel p-4 text-tinta-suave">
              <Icone nome="relogio" className="mt-0.5 text-tinta-fraca" />
              <span>A decisão aparece aqui até {p.recurso.prazo}.</span>
            </p>
          )}
        </div>
      ) : p.podeRecorrer ? (
        <form action={executar} aria-labelledby="titulo-recurso" className="cartao space-y-4 p-6">
          <h3 id="titulo-recurso" className="font-serif text-xl font-semibold text-tinta">
            Não concordou com a resposta?
          </h3>
          <p className="text-tinta-suave">
            Você pode recorrer à autoridade superior até {p.limiteDoRecurso} (Lei 12.527, art. 15). A decisão sai em até 5 dias.
          </p>
          <input type="hidden" name="operacao" value="recorrer" />
          <input type="hidden" name="protocolo" value={p.protocolo} />
          <input type="hidden" name="chave" value={chave} />
          <div>
            <label htmlFor="razoes" className={ROTULO}>
              Por que você recorre?
            </label>
            <textarea
              key={estado.razoes ?? ''}
              id="razoes"
              name="razoes"
              rows={5}
              defaultValue={estado.razoes}
              required
              minLength={10}
              maxLength={5000}
              aria-invalid={estado.erroDoRecurso ? true : undefined}
              aria-describedby={estado.erroDoRecurso ? 'razoes-erro' : undefined}
              className="campo mt-1.5 leading-relaxed"
            />
            <ErroDoCampo id="razoes" erro={estado.erroDoRecurso} />
          </div>
          <button type="submit" disabled={pendente} aria-busy={pendente || undefined} className="botao botao-primario">
            {pendente ? 'Enviando…' : 'Enviar recurso'}
          </button>
        </form>
      ) : p.respondido && p.limiteDoRecurso ? (
        <p className="text-sm text-tinta-fraca">O prazo para recorrer terminou em {p.limiteDoRecurso}.</p>
      ) : null}

      <div>
        <h3 className="font-serif text-xl font-semibold text-tinta">Seu pedido</h3>
        <Texto texto={p.pedido} />
      </div>
    </section>
  );
}
