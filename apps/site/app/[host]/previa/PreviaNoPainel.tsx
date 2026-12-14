'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { desenharPrevia } from './acoes';

/** Mensagens que o construtor do painel manda para a moldura (`pagina`: a inicial ou uma página própria). */
type MensagemDoPainel =
  | { tipo: 'dados'; dados: unknown; selecionado: string | null; pagina?: 'inicial' | 'propria' }
  | { tipo: 'destacar'; id: string | null };

/**
 * Só na prévia: some o que atrapalha a edição (aviso de cookies, VLibras), o bloco sob o
 * ponteiro ganha contorno, o selecionado no construtor fica marcado e o bloco que não tem
 * o que mostrar agora aparece como um aviso, para continuar clicável.
 */
const ESTILOS_DA_PREVIA = `
[aria-label="Aviso de cookies"], [vw] { display: none !important; }
[data-bloco] { cursor: pointer; scroll-margin: 7rem; }
[data-bloco] iframe { pointer-events: none; }
[data-bloco]:hover { outline: 2px dashed color-mix(in srgb, var(--cor-primaria) 55%, transparent); outline-offset: 0.5rem; }
[data-bloco][data-selecionado] { outline: 3px solid var(--cor-primaria); outline-offset: 0.5rem; }
[data-bloco]:empty { margin-top: 4rem; padding: 1.25rem 1.5rem; border: 2px dashed #d6d3d1; border-radius: 1rem; color: #57534e; }
[data-bloco]:empty::before { content: attr(data-vazio); }
`;

function marcarSelecionado(id: string | null, rolar: boolean) {
  for (const bloco of document.querySelectorAll<HTMLElement>('[data-bloco]')) {
    const este = bloco.dataset.bloco === id;
    bloco.toggleAttribute('data-selecionado', este);
    if (este && rolar) bloco.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/**
 * Recebe o rascunho da janela do painel (e só dela: origem conferida), pede o desenho à
 * vitrine e avisa o painel do bloco clicado. Na prévia nada navega: link e formulário
 * ficam parados, para um clique escolher o bloco em vez de sair da página.
 */
export function PreviaNoPainel({ origemDoPainel }: { origemDoPainel: string | null }) {
  const [conteudo, setConteudo] = useState<ReactNode>(null);
  const [estado, setEstado] = useState<'esperando' | 'pronta' | 'fora-do-painel' | 'erro'>('esperando');
  const ultimoPedido = useRef(0);
  const selecionado = useRef<string | null>(null);

  useEffect(() => {
    if (!origemDoPainel || window.parent === window) {
      setEstado('fora-do-painel');
      return;
    }
    const painel = origemDoPainel;

    function receber(evento: MessageEvent) {
      if (evento.origin !== painel || evento.source !== window.parent) return;
      const mensagem = evento.data as MensagemDoPainel | null;
      if (mensagem?.tipo === 'dados') {
        selecionado.current = mensagem.selecionado;
        const pedido = ++ultimoPedido.current;
        desenharPrevia(mensagem.dados, mensagem.pagina)
          .then((elemento) => {
            // Respostas fora de ordem: vale só a do último rascunho recebido.
            if (pedido !== ultimoPedido.current) return;
            setConteudo(elemento);
            setEstado('pronta');
          })
          .catch(() => {
            if (pedido === ultimoPedido.current) setEstado('erro');
          });
      } else if (mensagem?.tipo === 'destacar') {
        selecionado.current = mensagem.id;
        marcarSelecionado(mensagem.id, true);
      }
    }

    function clicar(evento: MouseEvent) {
      const alvo = evento.target instanceof Element ? evento.target : null;
      const bloco = alvo?.closest<HTMLElement>('[data-bloco]');
      if (!bloco && !alvo?.closest('a')) return;
      // Para antes de chegar ao React: nem o <Link> navega. Botões da casca (fonte,
      // contraste) continuam funcionando, para conferir a página como o cidadão pode ver.
      evento.preventDefault();
      evento.stopPropagation();
      if (bloco?.dataset.bloco) window.parent.postMessage({ tipo: 'selecionar', id: bloco.dataset.bloco }, painel);
    }

    function enviar(evento: SubmitEvent) {
      evento.preventDefault();
      evento.stopPropagation();
    }

    window.addEventListener('message', receber);
    document.addEventListener('click', clicar, true);
    document.addEventListener('submit', enviar, true);
    window.parent.postMessage({ tipo: 'pronta' }, painel);
    return () => {
      window.removeEventListener('message', receber);
      document.removeEventListener('click', clicar, true);
      document.removeEventListener('submit', enviar, true);
    };
  }, [origemDoPainel]);

  // A cada desenho novo, a marca volta ao bloco selecionado (sem rolar a página).
  useEffect(() => {
    if (conteudo) marcarSelecionado(selecionado.current, false);
  }, [conteudo]);

  return (
    <>
      <style>{ESTILOS_DA_PREVIA}</style>
      {estado === 'fora-do-painel' ? (
        <p className="cartao mt-10 p-6 text-tinta-suave">
          Esta página mostra a prévia do construtor e só funciona dentro do painel.
        </p>
      ) : estado === 'erro' ? (
        <p className="cartao mt-10 p-6 text-tinta-suave">Não foi possível desenhar a prévia. Ela volta na próxima alteração.</p>
      ) : estado === 'esperando' ? (
        <p className="mt-10 text-tinta-suave">Carregando a prévia…</p>
      ) : (
        conteudo
      )}
    </>
  );
}
