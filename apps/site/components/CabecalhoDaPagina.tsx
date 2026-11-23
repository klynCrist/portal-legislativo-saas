import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icone } from './Icone';

export interface Etapa {
  href: string;
  rotulo: string;
}

interface CabecalhoDaPaginaProps {
  titulo: string;
  /** Páginas acima desta na trilha; "Início" entra sozinha. */
  trilha?: Etapa[];
  /** Nome curto desta página na trilha, quando o título é longo. */
  rotuloNaTrilha?: string;
  /** Linha curta acima do título (categoria, tipo do documento). */
  sobretitulo?: ReactNode;
  /** Texto de abertura, logo abaixo do título. */
  descricao?: ReactNode;
  /** Foto ou selo à esquerda do título (página do vereador). */
  midia?: ReactNode;
  /** O que pertence ao topo da página: filtros, busca, dados da publicação. */
  children?: ReactNode;
}

/** Trilha de navegação: responde "onde estou" e leva de volta a qualquer nível acima. */
function Trilha({ etapas, atual }: { etapas: Etapa[]; atual: string }) {
  return (
    <nav aria-label="Você está aqui" className="nao-imprimir text-sm">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-tinta-suave">
        {etapas.map((etapa) => (
          <li key={etapa.href} className="flex items-center gap-1">
            <Link
              href={etapa.href}
              className="rounded underline decoration-linha-forte decoration-1 underline-offset-4 hover:text-tinta hover:decoration-current"
            >
              {etapa.rotulo}
            </Link>
            <Icone nome="chevron-direita" className="size-3.5 text-tinta-fraca" />
          </li>
        ))}
        <li aria-current="page" className="max-w-[min(100%,36ch)] truncate font-medium text-tinta">
          {atual}
        </li>
      </ol>
    </nav>
  );
}

/**
 * Faixa clara no topo de cada página: trilha, título e abertura. Ocupa a largura
 * toda da tela, e o conteúdo da página começa logo abaixo.
 */
export function CabecalhoDaPagina({ titulo, trilha = [], rotuloNaTrilha, sobretitulo, descricao, midia, children }: CabecalhoDaPaginaProps) {
  return (
    <div className="sangria a11y-hc-fundo mb-10 border-b border-linha bg-papel sm:mb-12">
      <div className="container-portal pt-5 pb-10 sm:pb-12">
        <Trilha etapas={[{ href: '/', rotulo: 'Início' }, ...trilha]} atual={rotuloNaTrilha ?? titulo} />
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-6 sm:mt-10">
          {midia}
          <div className="min-w-0 grow basis-72">
            {sobretitulo ? <p className="rotulo mb-3 text-primaria-forte">{sobretitulo}</p> : null}
            <h1 className="max-w-4xl font-serif text-3xl font-semibold tracking-[-0.015em] text-tinta sm:text-4xl">{titulo}</h1>
            {descricao ? <div className="mt-4 max-w-3xl space-y-3 text-lg text-tinta-suave">{descricao}</div> : null}
          </div>
        </div>
        {children ? <div className="mt-8">{children}</div> : null}
      </div>
    </div>
  );
}
