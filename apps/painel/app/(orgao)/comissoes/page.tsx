import { listarComissoesDoPainel } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Aviso, CLASSE_LINK, Etiqueta, CLASSE_LINK_DA_LISTA, EstadoVazio, LinkDeCriar } from '@/components/ui';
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
        <LinkDeCriar href="/comissoes/nova">Nova comissão</LinkDeCriar>
      </div>
      <p className="mt-1.5 text-tinta-suave">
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
        <EstadoVazio icone="grupo" titulo="Nenhuma comissão ainda." acao={<LinkDeCriar href="/comissoes/nova">Nova comissão</LinkDeCriar>}>
          Cadastre as comissões permanentes e temporárias e escolha os membros entre os vereadores.
        </EstadoVazio>
      ) : (
        <div className="mt-6 overflow-x-auto cartao">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Comissões, na ordem em que aparecem no portal (as inativas no fim)</caption>
            <thead className="cabecalho-da-tabela">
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
                <tr key={comissao.id} className="border-t border-linha transition-colors hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <Link href={`/comissoes/${comissao.id}`} className={CLASSE_LINK_DA_LISTA}>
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
