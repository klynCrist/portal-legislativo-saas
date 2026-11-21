import type { Metadata } from 'next';
import { exigirOrgao } from '@/lib/orgao';
import { digitosDoTelefone } from '@/lib/texto';

export const metadata: Metadata = { title: 'Acessibilidade' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

const ATALHOS = [
  { tecla: '1', destino: 'Conteúdo da página' },
  { tecla: '2', destino: 'Menu principal' },
  { tecla: '3', destino: 'Busca' },
  { tecla: '4', destino: 'Rodapé' },
];

export default async function Acessibilidade({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);

  return (
    <div className="max-w-3xl space-y-8 text-gray-800">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Acessibilidade</h1>
        <p className="mt-4">
          Este portal segue o Modelo de Acessibilidade em Governo Eletrônico (eMAG) e as Diretrizes de
          Acessibilidade para Conteúdo Web (WCAG 2.1), nível AA, para que todas as pessoas possam usá-lo,
          inclusive com leitor de tela, só com o teclado ou com baixa visão.
        </p>
      </div>

      <section aria-labelledby="titulo-atalhos">
        <h2 id="titulo-atalhos" className="text-xl font-semibold text-gray-900">
          Atalhos de teclado
        </h2>
        <table className="mt-3 w-full max-w-md border-collapse text-left text-sm">
          <caption className="sr-only">Atalhos disponíveis em todas as páginas</caption>
          <thead>
            <tr className="border-b border-gray-400">
              <th scope="col" className="py-2 pr-4">
                Tecla
              </th>
              <th scope="col" className="py-2">
                Vai para
              </th>
            </tr>
          </thead>
          <tbody>
            {ATALHOS.map((atalho) => (
              <tr key={atalho.tecla} className="border-b border-gray-200">
                <td className="py-2 pr-4 font-mono">{atalho.tecla}</td>
                <td className="py-2">{atalho.destino}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-sm">
          Como usar: no Chrome e no Edge, <kbd>Alt</kbd> + número; no Firefox, <kbd>Alt</kbd> +{' '}
          <kbd>Shift</kbd> + número; no Safari (macOS), <kbd>Control</kbd> + <kbd>Option</kbd> + número.
        </p>
      </section>

      <section aria-labelledby="titulo-recursos">
        <h2 id="titulo-recursos" className="text-xl font-semibold text-gray-900">
          Recursos do portal
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>
            Barra de acessibilidade no topo: aumentar e diminuir a fonte (até 200%) e ativar o alto
            contraste. As escolhas ficam guardadas no seu navegador.
          </li>
          <li>VLibras: tradução do conteúdo para a Língua Brasileira de Sinais, pelo botão no canto da tela.</li>
          <li>Navegação completa pelo teclado, com o foco sempre visível.</li>
          <li>Contraste mínimo de 4,5:1 entre texto e fundo, nas cores de cada órgão.</li>
        </ul>
      </section>

      <section aria-labelledby="titulo-barreira">
        <h2 id="titulo-barreira" className="text-xl font-semibold text-gray-900">
          Encontrou alguma barreira?
        </h2>
        <p className="mt-3">
          Avise a {orgao.nomeOficial}
          {orgao.email || orgao.telefone ? ': ' : ' pelos canais de atendimento informados no rodapé.'}
          {orgao.email ? (
            <a href={`mailto:${orgao.email}`} className="text-primaria-forte underline">
              {orgao.email}
            </a>
          ) : null}
          {orgao.email && orgao.telefone ? ' ou ' : null}
          {orgao.telefone ? (
            <a href={`tel:+55${digitosDoTelefone(orgao.telefone)}`} className="text-primaria-forte underline">
              {orgao.telefone}
            </a>
          ) : null}
          {orgao.email || orgao.telefone ? '.' : null}
        </p>
      </section>
    </div>
  );
}
