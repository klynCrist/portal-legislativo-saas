'use client';

import { useEffect } from 'react';
import { lerNumeroContavel, textoDaContagem } from '@/lib/numeros';

const DURACAO_DA_CONTAGEM = 1600;

function abaixoDaTela(elemento: Element): boolean {
  return elemento.getBoundingClientRect().top > window.innerHeight;
}

/**
 * Os efeitos da página inicial, todos de enfeite: sem JavaScript ou com o movimento
 * reduzido, a página já aparece inteira e com os números finais. Só o que está abaixo da
 * tela ao carregar espera (o que já está à vista não pisca):
 *
 * - `data-revelar` (o bloco): invisível até entrar na tela, e então sobe aparecendo;
 * - `data-contar` (o número): conta do zero até o valor quando aparece. O texto final
 *   continua no lugar (transparente, para o leitor de tela e para não mudar a largura), e
 *   a contagem passa num `span` vazio por cima, que o React não controla.
 */
export function AnimacoesDaPagina() {
  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches || !('IntersectionObserver' in window)) return;

    const blocos = [...document.querySelectorAll<HTMLElement>('[data-revelar]')].filter(abaixoDaTela);
    const revelar = new IntersectionObserver(
      (entradas) => {
        for (const { isIntersecting, target } of entradas) {
          if (!isIntersecting) continue;
          (target as HTMLElement).dataset.revelar = 'revelado';
          revelar.unobserve(target);
        }
      },
      { rootMargin: '0px 0px -6% 0px' },
    );
    for (const bloco of blocos) {
      bloco.dataset.revelar = 'esperando';
      revelar.observe(bloco);
    }

    const quadros = new Set<number>();
    const numeros = [...document.querySelectorAll<HTMLElement>('[data-contar]')].filter(abaixoDaTela);
    const contagem = (alvo: HTMLElement) => alvo.querySelector<HTMLElement>('[data-contagem]');

    function terminar(alvo: HTMLElement) {
      delete alvo.dataset.contando;
      const camada = contagem(alvo);
      if (camada) camada.textContent = '';
    }

    function contar(alvo: HTMLElement) {
      const numero = lerNumeroContavel(alvo.dataset.contar ?? '');
      const camada = contagem(alvo);
      if (!numero || !camada) {
        terminar(alvo);
        return;
      }
      const inicio = performance.now();
      const quadro = (agora: number) => {
        const progresso = (agora - inicio) / DURACAO_DA_CONTAGEM;
        if (progresso >= 1) {
          terminar(alvo);
          return;
        }
        camada.textContent = textoDaContagem(numero, progresso);
        quadros.add(requestAnimationFrame(quadro));
      };
      quadros.add(requestAnimationFrame(quadro));
    }

    const observarNumeros = new IntersectionObserver(
      (entradas) => {
        for (const { isIntersecting, target } of entradas) {
          if (!isIntersecting) continue;
          observarNumeros.unobserve(target);
          contar(target as HTMLElement);
        }
      },
      { threshold: 0.6 },
    );
    for (const alvo of numeros) {
      const numero = lerNumeroContavel(alvo.dataset.contar ?? '');
      const camada = contagem(alvo);
      if (!numero || !camada) continue;
      alvo.dataset.contando = '';
      camada.textContent = textoDaContagem(numero, 0);
      observarNumeros.observe(alvo);
    }

    // Ao sair (ou no ensaio duplo do modo estrito), tudo volta ao estado final.
    return () => {
      revelar.disconnect();
      observarNumeros.disconnect();
      for (const quadro of quadros) cancelAnimationFrame(quadro);
      for (const bloco of blocos) bloco.dataset.revelar = '';
      for (const alvo of numeros) terminar(alvo);
    };
  }, []);

  return null;
}
