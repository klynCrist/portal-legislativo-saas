import Link from 'next/link';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { Brasao } from './Brasao';
import { MENU_PRINCIPAL } from './menu';
import { Navegacao } from './Navegacao';

export function Cabecalho({ orgao }: { orgao: OrgaoDaVitrine }) {
  return (
    <header className="border-b-4 border-destaque bg-white">
      <div className="mx-auto max-w-6xl px-4 py-4">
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
        <div className="mt-4">
          <Navegacao itens={MENU_PRINCIPAL} />
        </div>
      </div>
    </header>
  );
}
