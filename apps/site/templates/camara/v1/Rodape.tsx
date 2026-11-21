import Link from 'next/link';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { digitosDoTelefone } from '@/lib/texto';
import { MENU_PRINCIPAL, PAGINAS_INSTITUCIONAIS } from './menu';

const LINK = 'underline underline-offset-2 hover:no-underline focus:outline-2 focus:outline-offset-2';
const TITULO = 'mb-2 font-semibold';

export function Rodape({ orgao }: { orgao: OrgaoDaVitrine }) {
  const temContato = orgao.telefone || orgao.email;
  const temAtendimento = orgao.horarioAtendimento || orgao.endereco || orgao.sessoesOrdinarias;

  return (
    <footer id="rodape" tabIndex={-1} className="a11y-hc-fundo bg-primaria text-primaria-texto focus:outline-none">
      <h2 className="sr-only">Rodapé</h2>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-bold">{orgao.nomeOficial}</p>
          <p className="mt-1 text-sm">CNPJ {orgao.cnpj}</p>
        </div>

        {temContato ? (
          <div>
            <h3 className={TITULO}>Contato</h3>
            <ul className="space-y-1 text-sm">
              {orgao.telefone ? (
                <li>
                  <a href={`tel:+55${digitosDoTelefone(orgao.telefone)}`} className={LINK}>
                    {orgao.telefone}
                  </a>
                </li>
              ) : null}
              {orgao.email ? (
                <li>
                  <a href={`mailto:${orgao.email}`} className={LINK}>
                    {orgao.email}
                  </a>
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}

        {temAtendimento ? (
          <div>
            <h3 className={TITULO}>Atendimento</h3>
            <ul className="space-y-1 text-sm">
              {orgao.horarioAtendimento ? <li>{orgao.horarioAtendimento}</li> : null}
              {orgao.endereco ? <li>{orgao.endereco}</li> : null}
              {orgao.sessoesOrdinarias ? <li>Sessões ordinárias: {orgao.sessoesOrdinarias}</li> : null}
            </ul>
          </div>
        ) : null}

        <nav aria-label="Páginas do portal">
          <h3 className={TITULO}>Portal</h3>
          <ul className="space-y-1 text-sm">
            {[...MENU_PRINCIPAL.slice(1), ...PAGINAS_INSTITUCIONAIS].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={LINK}>
                  {item.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {orgao.redes.length > 0 ? (
        <div className="mx-auto max-w-6xl px-4 pb-8">
          <h3 className={TITULO}>Redes oficiais</h3>
          <ul className="flex flex-wrap gap-4 text-sm">
            {orgao.redes.map((rede) => (
              <li key={rede.nome}>
                <a href={rede.url} className={LINK} target="_blank" rel="noopener noreferrer">
                  {rede.nome}
                  <span className="sr-only"> (abre em nova aba)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </footer>
  );
}
