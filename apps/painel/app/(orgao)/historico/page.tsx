import { listarHistorico } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Paginacao } from '@/components/Paginacao';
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
      <h1 className="text-2xl font-semibold">Histórico</h1>
      <p className="mt-2 text-gray-700">
        Tudo o que foi criado, alterado ou excluído no painel deste órgão. Os registros não podem ser alterados nem apagados.
      </p>

      {historico.itens.length === 0 ? (
        <p className="mt-6 text-gray-700">Nenhuma alteração registrada ainda.</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-md border border-gray-300 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Alterações do painel, da mais recente para a mais antiga</caption>
            <thead className="bg-gray-100">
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
                <tr key={registro.id} className="border-t border-gray-200 align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                    <time dateTime={registro.criadoEm.toISOString()}>{dataHora(registro.criadoEm, fuso)}</time>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-medium text-gray-900">{registro.usuarioNome ?? 'Sistema'}</span>
                    {registro.usuarioEmail ? <span className="block text-gray-600">{registro.usuarioEmail}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-gray-900">{registro.resumo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Paginacao pagina={historico.pagina} totalDePaginas={historico.totalDePaginas} caminho="/historico" />
    </>
  );
}
