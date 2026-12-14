'use client';

import { BLOCOS_CAMARA_V1, blocoPermitido, MAXIMO_DE_BLOCOS, type TipoDeBloco } from '@portal/blocos';
import { Icone } from '@portal/ui';
import { createUsePuck } from '@puckeditor/core';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { CLASSE_BOTAO, VARIANTES_DO_BOTAO } from '@/components/ui';
import type { ConfigDoConstrutor } from '@/lib/construtor/config';
import { paraRascunho, ZONA_DA_PAGINA } from '@/lib/construtor/dados';
import { dataEHora, hora, useConstrutor } from './contexto';

const usePuck = createUsePuck<ConfigDoConstrutor>();

/** Posição de um bloco no Puck (o tipo dele não é exportado). */
type PosicaoDoBloco = { index: number; zone?: string };

const BOTAO_PEQUENO =
  'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-tinta ring-1 ring-linha-forte ring-inset transition-colors hover:bg-papel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca disabled:cursor-not-allowed disabled:opacity-50';

function nomeDoBloco(tipo: string): string {
  return tipo in BLOCOS_CAMARA_V1 ? BLOCOS_CAMARA_V1[tipo as TipoDeBloco].rotulo : tipo;
}

// --- Prévia ---------------------------------------------------------------------

/** Mensagens que a prévia (vitrine) manda para o construtor. */
type MensagemDaPrevia = { tipo: 'pronta' } | { tipo: 'selecionar'; id: string };

/**
 * A prévia é a própria vitrine numa moldura (rota /previa): o construtor manda o
 * rascunho a cada pausa, a vitrine desenha com os mesmos blocos e dados da página
 * inicial, e o clique num bloco da prévia escolhe o bloco aqui. As mensagens só valem
 * de e para a origem da vitrine do órgão.
 */
export function MolduraDaPrevia() {
  const { enderecoDaPrevia, tipoDaPagina, tituloDaPagina } = useConstrutor();
  const dados = usePuck((s) => s.appState.data);
  const selecionado = usePuck((s) => s.selectedItem?.props.id ?? null);
  const dispatch = usePuck((s) => s.dispatch);
  const moldura = useRef<HTMLIFrameElement>(null);
  const pronta = useRef(false);
  const ultimo = useRef({ dados, selecionado });
  ultimo.current = { dados, selecionado };
  const origem = useMemo(() => {
    try {
      return enderecoDaPrevia ? new URL(enderecoDaPrevia).origin : null;
    } catch {
      return null;
    }
  }, [enderecoDaPrevia]);

  const enviar = useRef((mensagem: unknown) => {
    if (origem && pronta.current) moldura.current?.contentWindow?.postMessage(mensagem, origem);
  });
  enviar.current = (mensagem: unknown) => {
    if (origem && pronta.current) moldura.current?.contentWindow?.postMessage(mensagem, origem);
  };

  // Rascunho para a prévia, um instante depois da última alteração.
  useEffect(() => {
    const espera = window.setTimeout(() => {
      enviar.current({ tipo: 'dados', dados: paraRascunho(dados), selecionado: ultimo.current.selecionado, pagina: tipoDaPagina });
    }, 250);
    return () => window.clearTimeout(espera);
  }, [dados, tipoDaPagina]);

  useEffect(() => {
    enviar.current({ tipo: 'destacar', id: selecionado });
  }, [selecionado]);

  useEffect(() => {
    function receber(evento: MessageEvent) {
      if (!origem || evento.origin !== origem || evento.source !== moldura.current?.contentWindow) return;
      const mensagem = evento.data as MensagemDaPrevia | null;
      if (mensagem?.tipo === 'pronta') {
        pronta.current = true;
        const { dados: atuais, selecionado: escolhido } = ultimo.current;
        enviar.current({ tipo: 'dados', dados: paraRascunho(atuais), selecionado: escolhido, pagina: tipoDaPagina });
      } else if (mensagem?.tipo === 'selecionar') {
        const indice = ultimo.current.dados.content.findIndex((bloco) => bloco.props.id === mensagem.id);
        if (indice >= 0) dispatch({ type: 'setUi', ui: { itemSelector: { index: indice, zone: ZONA_DA_PAGINA } } });
      }
    }
    window.addEventListener('message', receber);
    return () => window.removeEventListener('message', receber);
  }, [origem, dispatch, tipoDaPagina]);

  if (!enderecoDaPrevia || !origem) {
    return (
      <p className="m-6 rounded-xl border border-linha bg-white p-5 text-sm text-tinta-suave">
        Sem o endereço da vitrine (variável <code>URL_DA_VITRINE</code>), a prévia não aparece. Os blocos continuam editáveis.
      </p>
    );
  }
  return (
    <iframe
      ref={moldura}
      src={enderecoDaPrevia}
      title={`Prévia de “${tituloDaPagina}”, como fica na vitrine`}
      className="block h-full w-full border-0 bg-white"
    />
  );
}

// --- Incluir blocos ---------------------------------------------------------------

/** Os blocos do template, para incluir depois do bloco escolhido (ou no fim da página). */
export function ListaParaIncluir() {
  const { tipoDaPagina } = useConstrutor();
  const conteudo = usePuck((s) => s.appState.data.content);
  const escolhido = usePuck((s) => s.appState.ui.itemSelector);
  const dispatch = usePuck((s) => s.dispatch);
  const cheia = conteudo.length >= MAXIMO_DE_BLOCOS;
  const temAbertura = conteudo.some((bloco) => bloco.type === 'Abertura');

  function incluir(tipo: TipoDeBloco) {
    const naPagina = escolhido && (escolhido.zone ?? ZONA_DA_PAGINA) === ZONA_DA_PAGINA;
    const destino = naPagina ? escolhido.index + 1 : conteudo.length;
    dispatch({ type: 'insert', componentType: tipo, destinationIndex: destino, destinationZone: ZONA_DA_PAGINA });
    dispatch({ type: 'setUi', ui: { itemSelector: { index: destino, zone: ZONA_DA_PAGINA } } });
  }

  return (
    <div className="space-y-3 p-3">
      <p className="text-sm text-tinta-suave">
        {escolhido ? 'O bloco novo entra logo depois do bloco escolhido.' : 'O bloco novo entra no fim da página.'}
      </p>
      {cheia ? <p className="text-sm font-semibold text-tinta">A página chegou ao limite de {MAXIMO_DE_BLOCOS} blocos.</p> : null}
      <ul className="space-y-2">
        {/* Só os blocos deste tipo de página: a própria não tem a abertura (Fase 8a). */}
        {(Object.keys(BLOCOS_CAMARA_V1) as TipoDeBloco[]).filter((tipo) => blocoPermitido(tipo, tipoDaPagina)).map((tipo) => {
          const { rotulo, descricao } = BLOCOS_CAMARA_V1[tipo];
          const repetida = tipo === 'Abertura' && temAbertura;
          return (
            <li key={tipo}>
              <button
                type="button"
                onClick={() => incluir(tipo)}
                disabled={cheia || repetida}
                className="group flex w-full items-start gap-3 rounded-xl border border-linha bg-white p-3 text-left transition-colors hover:border-tinta-suave hover:bg-papel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Icone nome="mais" className="mt-0.5 size-4 shrink-0 text-marca" />
                <span>
                  <span className="block text-sm font-semibold text-tinta">{rotulo}</span>
                  <span className="mt-0.5 block text-xs text-tinta-suave">
                    {repetida ? 'A página já tem uma abertura (ela traz o nome da Câmara no título principal).' : descricao}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// --- Barra do bloco escolhido -------------------------------------------------------

/** Acima dos campos: o nome do bloco escolhido e subir, descer, duplicar e remover. */
/**
 * Marca onde ficam os campos da página própria (o título), para os avisos levarem o foco
 * até eles. Atributo, não `id`: o Puck desenha a barra duas vezes (uma fica escondida).
 */
const CAMPOS_DA_PAGINA = 'data-campos-da-pagina';

export function BarraDoBloco({ itemSelector, children }: { itemSelector?: PosicaoDoBloco | null; children: ReactNode }) {
  const { tipoDaPagina } = useConstrutor();
  const total = usePuck((s) => s.appState.data.content.length);
  const item = usePuck((s) => s.selectedItem);
  const temAbertura = usePuck((s) => s.appState.data.content.some((bloco) => bloco.type === 'Abertura'));
  const dispatch = usePuck((s) => s.dispatch);
  const [confirmandoRemocao, setConfirmandoRemocao] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: trocar de bloco cancela a confirmação de remover.
  useEffect(() => setConfirmandoRemocao(false), [item?.props.id]);

  if (!itemSelector || !item) {
    // Página própria: sem bloco escolhido, a barra mostra os campos da página (o título).
    if (tipoDaPagina === 'propria') {
      return (
        <>
          <div className="border-b border-linha p-4">
            <p className="text-xs font-bold tracking-[0.08em] text-tinta-fraca uppercase">Página</p>
            <h2 className="mt-1 font-titulo text-lg font-semibold text-tinta">Dados da página</h2>
            <p className="mt-1 text-sm text-tinta-suave">Para editar um bloco, clique nele na prévia ou na lista “Blocos da página”.</p>
          </div>
          <div {...{ [CAMPOS_DA_PAGINA]: '' }}>{children}</div>
        </>
      );
    }
    return (
      <div className="p-4 text-sm text-tinta-suave">
        <p className="font-semibold text-tinta">Nenhum bloco escolhido</p>
        <p className="mt-1">Clique num bloco da prévia ou da lista “Blocos da página” para editar os campos dele.</p>
      </div>
    );
  }

  const zona = itemSelector.zone ?? ZONA_DA_PAGINA;
  const indice = itemSelector.index;
  const nome = nomeDoBloco(item.type);

  function mover(para: number) {
    dispatch({ type: 'reorder', sourceIndex: indice, destinationIndex: para, destinationZone: zona });
    dispatch({ type: 'setUi', ui: { itemSelector: { index: para, zone: zona } } });
  }

  return (
    <>
      <div className="border-b border-linha p-4">
        <p className="text-xs font-bold tracking-[0.08em] text-tinta-fraca uppercase">Bloco {indice + 1} de {total}</p>
        <h2 className="mt-1 font-titulo text-lg font-semibold text-tinta">{nome}</h2>
        <div role="toolbar" aria-label={`Ações do bloco ${nome}`} className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={BOTAO_PEQUENO} disabled={indice === 0} onClick={() => mover(indice - 1)}>
            Subir
          </button>
          <button type="button" className={BOTAO_PEQUENO} disabled={indice >= total - 1} onClick={() => mover(indice + 1)}>
            Descer
          </button>
          <button
            type="button"
            className={BOTAO_PEQUENO}
            disabled={total >= MAXIMO_DE_BLOCOS || (item.type === 'Abertura' && temAbertura)}
            onClick={() => dispatch({ type: 'duplicate', sourceIndex: indice, sourceZone: zona })}
          >
            Duplicar
          </button>
          {confirmandoRemocao ? (
            <>
              <button
                type="button"
                className={`${BOTAO_PEQUENO} text-red-800 ring-red-300 hover:bg-red-50`}
                onClick={() => {
                  dispatch({ type: 'remove', index: indice, zone: zona });
                  dispatch({ type: 'setUi', ui: { itemSelector: null } });
                }}
              >
                Sim, remover
              </button>
              <button type="button" className={BOTAO_PEQUENO} onClick={() => setConfirmandoRemocao(false)}>
                Cancelar
              </button>
            </>
          ) : (
            <button type="button" className={`${BOTAO_PEQUENO} text-red-800`} onClick={() => setConfirmandoRemocao(true)}>
              Remover
            </button>
          )}
        </div>
      </div>
      {children}
    </>
  );
}

// --- Cabeçalho ------------------------------------------------------------------------

function TextoDaSituacao() {
  const { situacao, temRascunho, publicadaEm, fuso, noAr, versoes } = useConstrutor();
  switch (situacao.tipo) {
    case 'salvando':
      return <>Salvando o rascunho…</>;
    case 'alterado':
      return <>Alterações ainda não salvas</>;
    case 'salvo':
      return (
        <>
          Rascunho salvo às {hora(situacao.em, fuso)}
          {situacao.por ? ` por ${situacao.por}` : ''}. A vitrine só muda ao publicar.
        </>
      );
    case 'erro':
      return <span className="font-semibold text-red-800">{situacao.mensagem}</span>;
    case 'sem-alteracoes':
      if (temRascunho) return <>Rascunho ainda não publicado.</>;
      if (!noAr) {
        return versoes.length === 0 ? (
          <>Página nova, ainda fora do ar: inclua os blocos e publique.</>
        ) : (
          <>Fora do ar: publique para a página voltar ao portal.</>
        );
      }
      return publicadaEm ? <>Igual à página publicada em {dataEHora(publicadaEm, fuso)}.</> : <>Igual à página padrão do template.</>;
  }
}

function PainelDeVersoes() {
  const { versoes, fuso, temRascunho, restaurarAgora } = useConstrutor();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [restaurando, setRestaurando] = useState<string | null>(null);

  async function restaurar(id: string) {
    if (temRascunho && !window.confirm('O rascunho atual vai ser trocado por esta versão. Continuar?')) return;
    setRestaurando(id);
    await restaurarAgora(id);
    setRestaurando(null);
    dialogo.current?.close();
  }

  return (
    <>
      <button type="button" className={BOTAO_PEQUENO} onClick={() => dialogo.current?.showModal()}>
        <Icone nome="relogio" className="size-4" />
        Versões
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby="titulo-versoes"
        className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-2xl border border-linha bg-white p-0 text-tinta shadow-xl backdrop:bg-stone-900/40"
      >
        <div className="flex items-start justify-between gap-4 border-b border-linha p-5">
          <div>
            <h2 id="titulo-versoes" className="font-titulo text-xl font-semibold">
              Versões publicadas
            </h2>
            <p className="mt-1 text-sm text-tinta-suave">A versão volta como rascunho: a vitrine só muda quando alguém publicar.</p>
          </div>
          <button type="button" className={BOTAO_PEQUENO} onClick={() => dialogo.current?.close()}>
            <Icone nome="fechar" className="size-4" />
            <span className="sr-only">Fechar</span>
          </button>
        </div>
        {versoes.length === 0 ? (
          <p className="p-5 text-sm text-tinta-suave">Nenhuma publicação feita pelo construtor ainda.</p>
        ) : (
          <ul className="max-h-[60vh] divide-y divide-linha overflow-y-auto">
            {versoes.map((versao, indice) => (
              <li key={versao.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="font-semibold">
                    {dataEHora(versao.publicadaEm, fuso)}
                    {indice === 0 ? <span className="ml-2 text-xs font-bold text-green-800 uppercase">no ar</span> : null}
                  </p>
                  <p className="text-sm text-tinta-suave">
                    Por {versao.publicadaPor} · {versao.blocos} {versao.blocos === 1 ? 'bloco' : 'blocos'}
                  </p>
                </div>
                <button
                  type="button"
                  className={BOTAO_PEQUENO}
                  disabled={restaurando !== null}
                  aria-busy={restaurando === versao.id || undefined}
                  onClick={() => restaurar(versao.id)}
                >
                  Trazer como rascunho
                </button>
              </li>
            ))}
          </ul>
        )}
      </dialog>
    </>
  );
}

function DescartarRascunho() {
  const { temRascunho, descartarAgora } = useConstrutor();
  const [confirmando, setConfirmando] = useState(false);
  const [descartando, setDescartando] = useState(false);
  if (!temRascunho) return null;
  if (!confirmando) {
    return (
      <button type="button" className={BOTAO_PEQUENO} onClick={() => setConfirmando(true)}>
        Descartar rascunho
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      Descartar e voltar à publicada?
      <button
        type="button"
        className={`${BOTAO_PEQUENO} text-red-800 ring-red-300 hover:bg-red-50`}
        disabled={descartando}
        onClick={async () => {
          setDescartando(true);
          await descartarAgora();
          setDescartando(false);
          setConfirmando(false);
        }}
      >
        Sim, descartar
      </button>
      <button type="button" className={BOTAO_PEQUENO} onClick={() => setConfirmando(false)}>
        Não
      </button>
    </span>
  );
}

function AvisosDoConstrutor() {
  const { problemas, conflito, aviso, fuso, fecharProblemas, resolverConflito } = useConstrutor();
  const dispatch = usePuck((s) => s.dispatch);
  const conteudo = usePuck((s) => s.appState.data.content);

  function irParaOBloco(id: string | null) {
    const indice = conteudo.findIndex((bloco) => bloco.props.id === id);
    if (indice >= 0) dispatch({ type: 'setUi', ui: { itemSelector: { index: indice, zone: ZONA_DA_PAGINA } } });
  }

  /** Sem bloco escolhido, a barra mostra o título da página: o foco vai para ele. */
  function irParaOTitulo() {
    dispatch({ type: 'setUi', ui: { itemSelector: null } });
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        // A cópia que aparece na tela (a outra fica escondida).
        const campos = document.querySelectorAll<HTMLInputElement>(`[${CAMPOS_DA_PAGINA}] input`);
        [...campos].find((campo) => campo.getClientRects().length > 0)?.focus();
      }),
    );
  }

  return (
    <>
      <div role="status" className="sr-only">
        {aviso}
      </div>
      {aviso ? (
        <p className="flex items-center gap-2 border-t border-green-200 bg-green-50 px-4 py-2 text-sm font-medium text-green-900">
          <Icone nome="check" className="size-4" />
          {aviso}
        </p>
      ) : null}
      {conflito ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 border-t border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="grow basis-80">
            <strong>{conflito.rascunhoPor ?? 'Outra pessoa'}</strong> salvou o rascunho
            {conflito.rascunhoEm ? ` às ${hora(conflito.rascunhoEm, fuso)}` : ''}, depois que você abriu o construtor. Para não
            apagar o trabalho dela, suas últimas alterações não foram salvas.
          </p>
          <button type="button" className={BOTAO_PEQUENO} onClick={() => resolverConflito('recarregar')}>
            Abrir o rascunho dela
          </button>
          <button type="button" className={BOTAO_PEQUENO} onClick={() => resolverConflito('sobrescrever')}>
            Salvar o meu por cima
          </button>
        </div>
      ) : null}
      {problemas.length > 0 ? (
        <div role="alert" className="border-t border-red-200 bg-red-50 px-4 py-3 text-sm text-red-950">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold">A página não foi publicada. Corrija antes:</p>
            <button type="button" className="rounded px-1 underline" onClick={fecharProblemas}>
              Fechar
            </button>
          </div>
          <ul className="mt-2 space-y-1">
            {problemas.map((problema) => (
              <li key={`${problema.blocoId}-${problema.mensagem}`}>
                {problema.blocoId ? (
                  <button type="button" className="text-left underline decoration-1 underline-offset-4" onClick={() => irParaOBloco(problema.blocoId)}>
                    {problema.bloco ? `${problema.bloco} — ` : ''}
                    {problema.mensagem}
                  </button>
                ) : problema.campo === 'titulo' ? (
                  <button type="button" className="text-left underline decoration-1 underline-offset-4" onClick={irParaOTitulo}>
                    {problema.mensagem}
                  </button>
                ) : (
                  problema.mensagem
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

/** Cabeçalho do construtor: voltar às páginas, situação do rascunho e as ações. */
export function CabecalhoDoConstrutor() {
  const {
    tipoDaPagina,
    tituloDaPagina,
    noAr,
    nomeDoOrgao,
    enderecoDaVitrine,
    podePublicar,
    publicando,
    temRascunho,
    situacao,
    publicarAgora,
    sairParaOPainel,
  } = useConstrutor();
  const historico = usePuck((s) => s.history);
  // Na página própria, o título acompanha o campo "Título da página" enquanto a pessoa digita.
  const tituloNoCampo = usePuck((s) => {
    const titulo = (s.appState.data.root.props as { titulo?: unknown } | undefined)?.titulo;
    return typeof titulo === 'string' ? titulo.trim() : '';
  });
  const titulo = tipoDaPagina === 'propria' ? tituloNoCampo || 'Página sem título' : tituloDaPagina;
  // Fora do ar, publicar põe a página de volta mesmo sem alteração.
  const nadaParaPublicar = !temRascunho && situacao.tipo === 'sem-alteracoes' && noAr;

  return (
    <header className="border-b border-linha bg-white">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <button type="button" onClick={sairParaOPainel} className={BOTAO_PEQUENO}>
          <Icone nome="seta-esquerda" className="size-4" />
          Páginas
        </button>
        <div className="min-w-0 grow basis-64">
          <h1 className="font-titulo text-lg leading-tight font-semibold text-tinta">
            {titulo} <span className="font-texto text-sm font-normal text-tinta-suave">· {nomeDoOrgao}</span>
          </h1>
          <p className="text-sm text-tinta-suave" aria-live="polite">
            <TextoDaSituacao />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={BOTAO_PEQUENO} disabled={!historico.hasPast} onClick={() => historico.back()}>
            Desfazer
          </button>
          <button type="button" className={BOTAO_PEQUENO} disabled={!historico.hasFuture} onClick={() => historico.forward()}>
            Refazer
          </button>
          <PainelDeVersoes />
          <DescartarRascunho />
          {enderecoDaVitrine ? (
            <a href={enderecoDaVitrine} target="_blank" rel="noopener noreferrer" className={BOTAO_PEQUENO}>
              {tipoDaPagina === 'inicial' ? 'Ver a vitrine' : 'Ver no portal'}
              <Icone nome="externo" className="size-4" />
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          ) : null}
          {podePublicar ? (
            <button
              type="button"
              onClick={publicarAgora}
              disabled={publicando || nadaParaPublicar}
              aria-busy={publicando || undefined}
              className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.primario} min-h-9 py-1.5`}
            >
              {publicando ? 'Publicando…' : nadaParaPublicar ? 'Publicada' : 'Publicar'}
            </button>
          ) : (
            <p className="max-w-56 text-xs text-tinta-suave">Quem publica são o responsável e os administradores do órgão.</p>
          )}
        </div>
      </div>
      <AvisosDoConstrutor />
    </header>
  );
}

// --- Lista dos blocos ---------------------------------------------------------------

// aria-disabled no lugar de disabled: o botão continua focável, e o foco do teclado não se
// perde quando o bloco chega ao topo ou ao fim da lista.
const BOTAO_DE_ICONE =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-tinta-suave transition-colors hover:bg-papel hover:text-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:bg-transparent aria-disabled:hover:text-tinta-suave';

/**
 * "Blocos da página", no lugar da lista do Puck (que tem botões sem nome para o leitor de
 * tela): cada bloco na ordem da página, com o título dele, o botão que escolhe o bloco e
 * os de subir e descer, todos com nome. A ordem muda pelos botões, que funcionam pelo
 * teclado (sem precisar arrastar); o foco acompanha o bloco e o leitor de tela ouve a
 * posição nova.
 */
export function ListaDosBlocos() {
  const conteudo = usePuck((s) => s.appState.data.content);
  const escolhido = usePuck((s) => s.appState.ui.itemSelector);
  const dispatch = usePuck((s) => s.dispatch);
  const [anuncio, setAnuncio] = useState('');

  if (conteudo.length === 0) {
    return <p className="p-4 text-sm text-tinta-suave">A página está sem blocos. Inclua um pela aba “Incluir”.</p>;
  }

  function escolher(indice: number) {
    dispatch({ type: 'setUi', ui: { itemSelector: { index: indice, zone: ZONA_DA_PAGINA } } });
  }

  function mover(de: number, para: number) {
    const bloco = conteudo[de];
    if (!bloco || para < 0 || para >= conteudo.length) return;
    dispatch({ type: 'reorder', sourceIndex: de, destinationIndex: para, destinationZone: ZONA_DA_PAGINA });
    dispatch({ type: 'setUi', ui: { itemSelector: { index: para, zone: ZONA_DA_PAGINA } } });
    setAnuncio(`${nomeDoBloco(bloco.type)} agora é o bloco ${para + 1} de ${conteudo.length}.`);
  }

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {anuncio}
      </p>
      <ol aria-label="Blocos da página, na ordem em que aparecem" className="space-y-1 p-3">
        {conteudo.map((bloco, indice) => {
          const atual = escolhido !== null && (escolhido.zone ?? ZONA_DA_PAGINA) === ZONA_DA_PAGINA && escolhido.index === indice;
          const nome = nomeDoBloco(bloco.type);
          const titulo = 'titulo' in bloco.props && typeof bloco.props.titulo === 'string' ? bloco.props.titulo.trim() : '';
          return (
            <li key={bloco.props.id} className={`flex items-center gap-0.5 rounded-xl pr-1 ${atual ? 'bg-marca-suave ring-1 ring-marca ring-inset' : ''}`}>
              <button
                type="button"
                aria-current={atual ? 'true' : undefined}
                onClick={() => escolher(indice)}
                className="min-w-0 grow rounded-xl px-3 py-2 text-left transition-colors hover:bg-papel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
              >
                <span className="block text-sm font-semibold text-tinta">
                  {indice + 1}. {nome}
                </span>
                {titulo && titulo !== nome ? <span className="block truncate text-xs text-tinta-suave">{titulo}</span> : null}
              </button>
              <button
                type="button"
                className={BOTAO_DE_ICONE}
                aria-disabled={indice === 0 || undefined}
                onClick={() => mover(indice, indice - 1)}
                aria-label={`Subir o bloco ${indice + 1}, ${nome}`}
              >
                <Icone nome="seta-direita" className="size-4 -rotate-90" />
              </button>
              <button
                type="button"
                className={BOTAO_DE_ICONE}
                aria-disabled={indice === conteudo.length - 1 || undefined}
                onClick={() => mover(indice, indice + 1)}
                aria-label={`Descer o bloco ${indice + 1}, ${nome}`}
              >
                <Icone nome="seta-direita" className="size-4 rotate-90" />
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
