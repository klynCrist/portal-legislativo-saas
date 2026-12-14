import { listarHistorico } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Paginacao } from '@/components/Paginacao';
import { EstadoVazio } from '@/components/ui';
import { dataHora, paginaDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao, podeVerHistorico } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

// Com a mesma checagem da página: para quem não pode ver, nem o título aparece no 404.
export async function generateMetadata(): Promise<Metadata> {
  const { papel } = await exigirOrgaoAtivo();
  return podeVerHistorico(papel) ? { title: 'Histórico' } : {};
}

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Auditoria do órgão: quem alterou o quê e quando. Só para o responsável e os administradores. */
export default async function Historico({ searchParams }: PaginaProps) {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeVerHistorico(papel)) notFound();
  const [historico, marca] = await Promise.all([
    listarHistorico(orgaoId, paginaDoParametro((await searchParams).pagina)),
    obterMarcaDoOrgao(orgaoId),
  ]);
  const fuso = fusoDaUf(marca?.uf ?? '');

  return (
    <>
      <h1 className="titulo-da-pagina">Histórico</h1>
      <p className="mt-2 text-tinta-suave">
        Tudo o que foi criado, alterado ou excluído no painel deste órgão. Os registros não podem ser alterados nem apagados.
      </p>

      {historico.itens.length === 0 ? (
        <EstadoVazio icone="relogio" titulo="Nenhuma alteração registrada ainda.">
          Cada criação, alteração ou exclusão feita no painel fica registrada aqui.
        </EstadoVazio>
      ) : (
        // Sem links nas linhas: a caixa recebe o foco para quem usa teclado rolar a tabela para o lado.
        <section
          aria-label="Alterações do painel"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: região rolável precisa do foco (WCAG 2.1.1).
          tabIndex={0}
          className="mt-6 overflow-x-auto cartao focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
        >
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Alterações do painel, da mais recente para a mais antiga</caption>
            <thead className="cabecalho-da-tabela">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Quando
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Quem
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  O que foi feito
                </th>
              </tr>
            </thead>
            <tbody>
              {historico.itens.map((registro) => (
                <tr key={registro.id} className="border-t border-linha transition-colors hover:bg-stone-50 align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">
                    <time dateTime={registro.criadoEm.toISOString()}>{dataHora(registro.criadoEm, fuso)}</time>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-medium text-tinta">{registro.usuarioNome ?? 'Sistema'}</span>
                    {registro.usuarioEmail ? <span className="block text-tinta-fraca">{registro.usuarioEmail}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-tinta">{registro.resumo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <Paginacao pagina={historico.pagina} totalDePaginas={historico.totalDePaginas} caminho="/historico" />
    </>
  );
}
