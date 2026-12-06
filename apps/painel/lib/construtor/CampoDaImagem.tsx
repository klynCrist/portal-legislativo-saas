'use client';

import { Icone } from '@portal/ui';
import { FieldLabel } from '@puckeditor/core';
import { useRef, useState } from 'react';
import { enviarImagemDoBloco, type ImagemNoCampo, listarImagensDaBiblioteca } from './acoes-de-imagem';

export interface PropsDoCampoDeImagem {
  id: string;
  rotulo: string;
  /** Chave da imagem escolhida, ou vazio. */
  valor: string;
  aoMudar: (chave: string) => void;
  somenteLeitura?: boolean;
}

const BOTAO =
  'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-white px-3 text-sm font-semibold text-tinta ring-1 ring-linha-forte ring-inset transition-colors hover:bg-papel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca disabled:cursor-not-allowed disabled:opacity-50';

/** Miniatura pela rota do painel (com sessão): mostra também a imagem que ainda não foi publicada. */
function miniatura(chave: string): string {
  return `/api/arquivos/${encodeURIComponent(chave)}?largura=480`;
}

/**
 * Campo de imagem do construtor (destaques, capa do vídeo): envia uma imagem nova ou
 * escolhe uma já enviada pelo órgão. Guarda só a chave; a descrição (eMAG) é outro campo
 * do bloco, conferido ao publicar.
 */
export function CampoDaImagem({ id, rotulo, valor, aoMudar, somenteLeitura = false }: PropsDoCampoDeImagem) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const seletor = useRef<HTMLInputElement>(null);
  const [busca, setBusca] = useState('');
  const [biblioteca, setBiblioteca] = useState<{ itens: ImagemNoCampo[]; total: number; pagina: number; termo: string } | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function carregar(termo: string, pagina: number) {
    setCarregando(true);
    try {
      const resposta = await listarImagensDaBiblioteca(termo, pagina);
      setBiblioteca((anterior) => ({
        itens: pagina > 1 && anterior ? [...anterior.itens, ...resposta.itens] : resposta.itens,
        total: resposta.total,
        pagina,
        termo,
      }));
    } catch {
      setErro('Não foi possível carregar a biblioteca. Tente de novo.');
    } finally {
      setCarregando(false);
    }
  }

  function abrir() {
    setErro(null);
    dialogo.current?.showModal();
    if (!biblioteca) void carregar('', 1);
  }

  function escolher(chave: string) {
    aoMudar(chave);
    dialogo.current?.close();
  }

  async function enviar() {
    const escolhido = seletor.current?.files?.[0];
    if (!escolhido) {
      setErro('Escolha uma imagem no computador.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const dados = new FormData();
      dados.set('imagem', escolhido);
      const resposta = await enviarImagemDoBloco(dados);
      if (!resposta.ok) {
        setErro(resposta.mensagem);
        return;
      }
      setBiblioteca(null);
      escolher(resposta.imagem.chave);
    } catch {
      setErro('Não foi possível enviar a imagem. Tente de novo.');
    } finally {
      setEnviando(false);
      if (seletor.current) seletor.current.value = '';
    }
  }

  return (
    <FieldLabel label={rotulo} el="div" readOnly={somenteLeitura}>
      {valor ? (
        // biome-ignore lint/performance/noImgElement: miniatura da rota do painel, já reduzida no envio.
        <img src={miniatura(valor)} alt="Imagem escolhida" className="aspect-video w-full rounded-lg bg-stone-100 object-cover ring-1 ring-linha" />
      ) : (
        <p className="rounded-lg border border-dashed border-linha-forte p-3 text-sm text-tinta-suave">Nenhuma imagem escolhida.</p>
      )}
      {somenteLeitura ? null : (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={BOTAO} onClick={abrir}>
            <Icone nome="mais" className="size-4" />
            {valor ? 'Trocar imagem' : 'Escolher imagem'}
          </button>
          {valor ? (
            <button type="button" className={BOTAO} onClick={() => aoMudar('')}>
              Tirar a imagem
            </button>
          ) : null}
        </div>
      )}

      <dialog
        ref={dialogo}
        aria-labelledby={`${id}-titulo`}
        className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-2xl border border-linha bg-white p-0 text-tinta shadow-xl backdrop:bg-stone-900/40"
      >
        <div className="flex items-start justify-between gap-4 border-b border-linha p-5">
          <h2 id={`${id}-titulo`} className="font-titulo text-xl font-semibold">
            {rotulo}
          </h2>
          <button type="button" className={BOTAO} onClick={() => dialogo.current?.close()}>
            <Icone nome="fechar" className="size-4" />
            <span className="sr-only">Fechar</span>
          </button>
        </div>

        <div className="max-h-[70vh] space-y-6 overflow-y-auto p-5">
          {erro ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900">
              {erro}
            </p>
          ) : null}

          <section aria-labelledby={`${id}-enviar`}>
            <h3 id={`${id}-enviar`} className="font-semibold">
              Enviar uma imagem nova
            </h3>
            <p className="mt-1 text-sm text-tinta-suave">
              JPEG, PNG ou WebP, até 10 MB. A imagem é guardada sem os dados de localização da foto.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label htmlFor={`${id}-arquivo`} className="sr-only">
                Imagem do computador
              </label>
              <input
                id={`${id}-arquivo`}
                ref={seletor}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="min-w-0 grow text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:font-semibold"
              />
              <button type="button" className={BOTAO} onClick={enviar} disabled={enviando} aria-busy={enviando || undefined}>
                {enviando ? 'Enviando…' : 'Enviar e usar'}
              </button>
            </div>
          </section>

          <section aria-labelledby={`${id}-biblioteca`}>
            <h3 id={`${id}-biblioteca`} className="font-semibold">
              Ou escolha uma imagem já enviada
            </h3>
            {/* Sem <form>: o campo já está dentro do formulário do Puck, e formulário dentro de formulário não vale. */}
            <search className="mt-3 flex gap-2">
              <label htmlFor={`${id}-busca`} className="sr-only">
                Buscar pelo nome do arquivo
              </label>
              <input
                id={`${id}-busca`}
                type="search"
                value={busca}
                onChange={(evento) => setBusca(evento.target.value)}
                onKeyDown={(evento) => {
                  if (evento.key !== 'Enter') return;
                  evento.preventDefault();
                  void carregar(busca, 1);
                }}
                placeholder="Nome do arquivo"
                className="min-h-9 min-w-0 grow rounded-lg border border-linha-forte px-3 text-sm"
              />
              <button type="button" className={BOTAO} onClick={() => carregar(busca, 1)}>
                Buscar
              </button>
            </search>
            {biblioteca && biblioteca.itens.length === 0 ? (
              <p className="mt-3 text-sm text-tinta-suave">
                {biblioteca.termo ? 'Nenhuma imagem com esse nome.' : 'O órgão ainda não enviou imagens.'}
              </p>
            ) : null}
            <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
              {biblioteca?.itens.map((imagem) => (
                <li key={imagem.chave}>
                  <button
                    type="button"
                    onClick={() => escolher(imagem.chave)}
                    aria-pressed={imagem.chave === valor}
                    className="group block w-full overflow-hidden rounded-lg text-left ring-1 ring-linha transition-shadow hover:ring-2 hover:ring-marca focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca aria-pressed:ring-2 aria-pressed:ring-marca"
                  >
                    {/* biome-ignore lint/performance/noImgElement: miniatura da rota do painel, já reduzida no envio. */}
                    <img src={miniatura(imagem.chave)} alt="" loading="lazy" className="aspect-[4/3] w-full bg-stone-100 object-cover" />
                    <span className="block truncate px-2 py-1.5 text-xs text-tinta-suave">{imagem.nomeOriginal}</span>
                  </button>
                </li>
              ))}
            </ul>
            {carregando ? <p className="mt-3 text-sm text-tinta-suave">Carregando…</p> : null}
            {biblioteca && biblioteca.itens.length < biblioteca.total && !carregando ? (
              <button type="button" className={`${BOTAO} mt-3`} onClick={() => carregar(biblioteca.termo, biblioteca.pagina + 1)}>
                Mais imagens
              </button>
            ) : null}
          </section>
        </div>
      </dialog>
    </FieldLabel>
  );
}
