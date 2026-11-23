import Link from 'next/link';
import { Icone, type NomeDoIcone } from '@/components/Icone';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { digitosDoTelefone } from '@/lib/texto';
import { Brasao } from './Brasao';
import { type ItemDeMenu, MENU_PRINCIPAL, PAGINAS_INSTITUCIONAIS } from './menu';

// Sublinhado discreto que firma no hover: o texto mantém a cor (e o contraste) da faixa.
const LINK = 'underline decoration-primaria-texto/40 decoration-1 underline-offset-4 transition-colors hover:decoration-primaria-texto';

const ICONE_DA_REDE: Record<string, NomeDoIcone> = {
  Facebook: 'facebook',
  Instagram: 'instagram',
  YouTube: 'youtube',
  'X (Twitter)': 'x',
};

function Coluna({ titulo, itens }: { titulo: string; itens: ItemDeMenu[] }) {
  return (
    <div className="grow basis-44">
      <h3 className="rotulo">{titulo}</h3>
      <ul className="mt-4 space-y-2.5">
        {itens.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className={LINK}>
              {item.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Rodape({ orgao }: { orgao: OrgaoDaVitrine }) {
  const temContato = orgao.telefone || orgao.email;
  const temAtendimento = orgao.horarioAtendimento || orgao.endereco || orgao.sessoesOrdinarias;
  const legislativo = MENU_PRINCIPAL.filter((item) => item.grupo === 'legislativo');
  // Página nova sem grupo cai aqui: nenhuma fica fora do rodapé.
  const servicos = MENU_PRINCIPAL.filter((item) => item.href !== '/' && item.grupo !== 'legislativo');

  return (
    <footer id="rodape" tabIndex={-1} className="sobre-primaria a11y-hc-fundo bg-primaria text-primaria-texto focus:outline-none">
      <h2 className="sr-only">Rodapé</h2>
      <div className="container-portal py-14">
        {/* Colunas lado a lado enquanto couberem; com a fonte grande, uma embaixo da outra. */}
        <div className="flex flex-wrap gap-x-12 gap-y-10">
          <div className="flex grow-[2] basis-80 items-start gap-4">
            <Brasao nome={orgao.nomeOficial} url={orgao.brasaoUrl} invertido />
            <div className="min-w-0">
              <p className="font-serif text-xl leading-tight font-semibold">{orgao.nomeOficial}</p>
              <p className="mt-1.5 text-sm">
                Poder Legislativo · {orgao.municipio}/{orgao.uf}
              </p>
              <p className="mt-1 text-sm tabular-nums">CNPJ {orgao.cnpj}</p>
            </div>
          </div>

          {temContato ? (
            <div className="grow basis-56">
              <h3 className="rotulo">Contato</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {orgao.telefone ? (
                  <li className="flex items-start gap-2.5">
                    <Icone nome="telefone" className="mt-0.5 size-4" />
                    <a href={`tel:+55${digitosDoTelefone(orgao.telefone)}`} className={LINK}>
                      {orgao.telefone}
                    </a>
                  </li>
                ) : null}
                {orgao.email ? (
                  <li className="flex items-start gap-2.5">
                    <Icone nome="email" className="mt-0.5 size-4" />
                    <a href={`mailto:${orgao.email}`} className={`${LINK} break-all`}>
                      {orgao.email}
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}

          {temAtendimento ? (
            <div className="grow basis-64">
              <h3 className="rotulo">Atendimento</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {orgao.horarioAtendimento ? (
                  <li className="flex items-start gap-2.5">
                    <Icone nome="relogio" className="mt-0.5 size-4" />
                    <span>{orgao.horarioAtendimento}</span>
                  </li>
                ) : null}
                {orgao.endereco ? (
                  <li className="flex items-start gap-2.5">
                    <Icone nome="local" className="mt-0.5 size-4" />
                    <span>{orgao.endereco}</span>
                  </li>
                ) : null}
                {orgao.sessoesOrdinarias ? (
                  <li className="flex items-start gap-2.5">
                    <Icone nome="calendario" className="mt-0.5 size-4" />
                    <span>Sessões ordinárias: {orgao.sessoesOrdinarias}</span>
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="mt-12 flex flex-wrap gap-x-12 gap-y-10 border-t border-primaria-texto/25 pt-10">
          <nav aria-label="Páginas do portal" className="nao-imprimir flex grow-[3] basis-96 flex-wrap gap-x-12 gap-y-10">
            <Coluna titulo="A Câmara" itens={legislativo} />
            <Coluna titulo="Informação e serviços" itens={servicos} />
            <Coluna titulo="Institucional" itens={PAGINAS_INSTITUCIONAIS} />
          </nav>

          {orgao.redes.length > 0 ? (
            <div className="grow basis-56">
              <h3 className="rotulo">Redes oficiais</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {orgao.redes.map((rede) => (
                  <li key={rede.nome}>
                    <a
                      href={rede.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="botao botao-contorno min-h-10 rounded-full px-4 py-2 text-sm"
                    >
                      <Icone nome={ICONE_DA_REDE[rede.nome] ?? 'externo'} className="size-4" />
                      {rede.nome}
                      <span className="sr-only"> (abre em nova aba)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
