import Link from 'next/link';
import { CampoDeBusca } from '@/components/CampoDeBusca';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { Brasao } from './Brasao';

/** Brasão, nome do órgão e busca. O menu vem logo abaixo, numa barra própria que gruda no topo. */
export function Cabecalho({ orgao }: { orgao: OrgaoDaVitrine }) {
  return (
    <header className="a11y-hc-fundo bg-white">
      {/* Com a fonte em 200%, a busca desce para a linha de baixo em vez de vazar para o lado. */}
      <div className="container-portal flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-5 sm:py-6">
        {/* flex-wrap: sem espaço ao lado do brasão, o nome desce inteiro (em vez de partir a palavra). */}
        <Link
          href="/"
          className="group flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3 rounded-xl"
        >
          <Brasao nome={orgao.nomeOficial} url={orgao.brasaoUrl} />
          <span className="min-w-0 grow basis-48">
            <span className="block font-serif text-xl leading-tight font-semibold tracking-[-0.01em] text-tinta decoration-1 underline-offset-4 group-hover:underline sm:text-2xl">
              {orgao.nomeOficial}
            </span>{' '}
            <span className="mt-1 block text-sm text-tinta-fraca">
              Poder Legislativo · {orgao.municipio}/{orgao.uf}
            </span>
            {/* O nome do link é o texto que aparece mais este aviso. Um aria-label trocaria esse
                texto e atrapalharia quem usa o computador pela voz (WCAG 2.5.3). */}
            <span className="sr-only"> (página inicial)</span>
          </span>
        </Link>

        {/* Destino do atalho 3 do eMAG (#busca). */}
        <CampoDeBusca
          id="busca"
          rotuloDoFormulario="Busca no portal"
          rotulo="Buscar no portal"
          placeholder="Buscar no portal"
          className="w-full md:w-auto md:basis-96"
        />
      </div>
    </header>
  );
}
