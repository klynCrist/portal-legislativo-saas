import Form from 'next/form';
import Link from 'next/link';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { Brasao } from './Brasao';
import { MENU_PRINCIPAL } from './menu';
import { Navegacao } from './Navegacao';

export function Cabecalho({ orgao }: { orgao: OrgaoDaVitrine }) {
  return (
    <header className="border-b-4 border-destaque bg-white">
      <div className="mx-auto max-w-6xl px-4 py-4">
        {/* Com a fonte em 200%, a busca desce para a linha de baixo em vez de vazar para o lado. */}
        <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-4 rounded focus:outline-2 focus:outline-offset-4"
            aria-label={`${orgao.nomeOficial}: página inicial`}
          >
            <Brasao nome={orgao.nomeOficial} url={orgao.brasaoUrl} />
            <span>
              <span className="block text-xl font-bold text-gray-900 sm:text-2xl">{orgao.nomeOficial}</span>
              <span className="block text-sm text-gray-700">
                Poder Legislativo · {orgao.municipio}/{orgao.uf}
              </span>
            </span>
          </Link>

          {/* Destino do atalho 3 do eMAG (#busca). */}
          <Form action="/busca" role="search" aria-label="Busca no portal" className="flex w-full gap-2 md:w-auto">
            <label htmlFor="busca" className="sr-only">
              Buscar no portal
            </label>
            <input
              id="busca"
              name="q"
              type="search"
              placeholder="Buscar no portal"
              className="min-w-0 flex-1 rounded border border-gray-500 px-3 py-2 text-gray-900 placeholder:text-gray-600 md:w-64"
            />
            <button
              type="submit"
              className="a11y-hc-fundo rounded bg-primaria px-4 py-2 font-medium text-primaria-texto hover:underline focus:outline-2 focus:outline-offset-2"
            >
              Buscar
            </button>
          </Form>
        </div>
        <div className="mt-4">
          <Navegacao itens={MENU_PRINCIPAL} />
        </div>
      </div>
    </header>
  );
}
