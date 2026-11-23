import { listarComissoesDoPainel } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Aviso, CLASSE_LINK, CLASSE_LINK_BOTAO, Etiqueta } from '@/components/ui';
import { textoDoParametro } from '@/lib/formatos';
import { exigirOrgaoAtivo } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Comissões' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Comissoes({ searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const [comissoes, busca] = await Promise.all([listarComissoesDoPainel(orgaoId), searchParams]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="titulo-da-pagina">Comissões</h1>
        <Link href="/comissoes/nova" className={CLASSE_LINK_BOTAO}>
          Nova comissão
        </Link>
      </div>
      <p className="mt-2 text-tinta-suave">
        Comissões permanentes e temporárias, com os membros e a função de cada um. Os membros vêm do cadastro de{' '}
        <Link href="/vereadores" className={CLASSE_LINK}>
          vereadores
        </Link>
        .
      </p>

      {textoDoParametro(busca.excluida) ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">Comissão excluída. Os dados ficaram guardados no histórico.</Aviso>
        </div>
      ) : null}

      {comissoes.length === 0 ? (
        <p className="mt-6 text-tinta-suave">Nenhuma comissão ainda. Cadastre pelo botão “Nova comissão”.</p>
      ) : (
        <div className="mt-6 overflow-x-auto cartao">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Comissões, na ordem em que aparecem no portal (as inativas no fim)</caption>
            <thead className="border-b border-linha bg-papel text-xs tracking-[0.06em] text-tinta-fraca uppercase">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Comissão
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Membros
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Situação
                </th>
              </tr>
            </thead>
            <tbody>
              {comissoes.map((comissao) => (
                <tr key={comissao.id} className="border-t border-linha transition-colors hover:bg-papel">
                  <td className="px-4 py-3">
                    <Link href={`/comissoes/${comissao.id}`} className={`font-medium ${CLASSE_LINK}`}>
                      {comissao.nome}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-tinta-suave">{comissao._count.membros || '—'}</td>
                  <td className="px-4 py-3">
                    <Etiqueta tom={comissao.ativa ? 'verde' : 'cinza'}>{comissao.ativa ? 'Ativa' : 'Inativa'}</Etiqueta>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
