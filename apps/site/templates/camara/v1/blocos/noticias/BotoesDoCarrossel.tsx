'use client';

import { useEffect, useState } from 'react';
import { Icone } from '@/components/Icone';

const BOTAO =
  'a11y-hc-fundo inline-flex size-11 items-center justify-center rounded-full bg-white text-primaria-forte ring-1 ring-linha-media transition-[background-color,box-shadow,transform] duration-200 ring-inset hover:bg-primaria/5 hover:ring-primaria-forte active:scale-[0.96] aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-disabled:hover:bg-white aria-disabled:hover:ring-linha-media';

/**
 * Anterior e próxima do carrossel (a lista `alvo`). São só um atalho: a lista rola com o
 * dedo, a roda e o teclado (os links), e sem JavaScript os botões nem aparecem. Na ponta,
 * o botão fica com `aria-disabled` (com `disabled`, o foco se perderia).
 */
/** `rotulo`: o que a lista tem, em minúsculas ("notícias"), para o nome dos botões. */
export function BotoesDoCarrossel({ alvo, rotulo }: { alvo: string; rotulo: string }) {
  const [pronto, setPronto] = useState(false);
  const [noInicio, setNoInicio] = useState(true);
  const [noFim, setNoFim] = useState(false);

  useEffect(() => {
    const lista = document.getElementById(alvo);
    if (!lista) return;
    const conferir = () => {
      setNoInicio(lista.scrollLeft <= 4);
      setNoFim(lista.scrollLeft + lista.clientWidth >= lista.scrollWidth - 4);
    };
    conferir();
    setPronto(true);
    lista.addEventListener('scroll', conferir, { passive: true });
    // A largura dos cartões muda sem a janela mudar (fonte da barra de acessibilidade, fontes
    // carregando): a lista e um cartão são observados também.
    const observador = new ResizeObserver(conferir);
    observador.observe(lista);
    if (lista.firstElementChild) observador.observe(lista.firstElementChild);
    return () => {
      lista.removeEventListener('scroll', conferir);
      observador.disconnect();
    };
  }, [alvo]);

  // Antes do JavaScript, ou com tudo cabendo na tela, os botões não servem: ficam invisíveis
  // (fora do Tab e do leitor de tela), mas guardam o lugar, para o título não pular.
  const escondidos = !pronto || (noInicio && noFim);

  function rolar(sentido: 1 | -1) {
    const lista = document.getElementById(alvo);
    if (!lista) return;
    const suave = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    lista.scrollBy({ left: sentido * lista.clientWidth * 0.8, behavior: suave ? 'smooth' : 'auto' });
  }

  return (
    <div className={`flex gap-2 ${escondidos ? 'invisible' : ''}`}>
      {/* "Voltar" e "avançar" o carrossel: "notícias anteriores" soaria como notícias mais antigas. */}
      <button type="button" aria-controls={alvo} aria-disabled={noInicio} onClick={() => !noInicio && rolar(-1)} className={BOTAO}>
        <Icone nome="seta-esquerda" className="size-5" />
        <span className="sr-only">Voltar o carrossel de {rotulo}</span>
      </button>
      <button type="button" aria-controls={alvo} aria-disabled={noFim} onClick={() => !noFim && rolar(1)} className={BOTAO}>
        <Icone nome="seta-direita" className="size-5" />
        <span className="sr-only">Avançar o carrossel de {rotulo}</span>
      </button>
    </div>
  );
}
