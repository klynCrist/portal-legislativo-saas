import { listarTransparenciaDoPainel, SECOES_DA_TRANSPARENCIA } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Paginacao } from '@/components/Paginacao';
import { Aviso, CLASSE_LINK, CLASSE_LINK_BOTAO, EtiquetaDePublicacao } from '@/components/ui';
import { paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { FILTRO_DE_PUBLICACAO, situacaoDoParametro } from '@/lib/publicacao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { CATEGORIAS, categoriaDoParametro } from '@/lib/transparencia';

export const metadata: Metadata = { title: 'Transparência' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = 'mt-1 block w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-gray-900';

export default async function Transparencia({ searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const busca = await searchParams;
  const categoria = categoriaDoParametro(textoDoParametro(busca.secao));
  const situacao = situacaoDoParametro(textoDoParametro(busca.situacao));
  const termo = (textoDoParametro(busca.busca) ?? '').trim().slice(0, 100);

  const resultado = await listarTransparenciaDoPainel(orgaoId, { categoria, situacao, busca: termo || null }, paginaDoParametro(busca.pagina));
  const filtrando = Boolean(categoria || situacao || termo);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Transparência</h1>
        <Link href={categoria ? `/transparencia/novo?secao=${categoria}` : '/transparencia/novo'} className={CLASSE_LINK_BOTAO}>
          Novo item
        </Link>
      </div>
      <p className="mt-2 text-gray-700">
        Links para os sistemas de transparência e arquivos obrigatórios (relatórios fiscais, balanços, contratos), por seção.
      </p>

      {textoDoParametro(busca.excluido) ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">Item excluído. Os dados ficaram guardados no histórico.</Aviso>
        </div>
      ) : null}

      {/* `key` com o valor da URL: "Limpar" navega sem recarregar, e só remontando o campo ele volta ao padrão. */}
      <form
        action="/transparencia"
        aria-label="Filtrar itens de transparência"
        className="mt-6 flex flex-wrap items-end gap-4 rounded-md border border-gray-300 bg-white p-4"
      >
        <div className="min-w-0 grow basis-64">
          <label htmlFor="filtro-secao" className="text-sm font-medium">
            Seção
          </label>
          <select key={categoria ?? ''} id="filtro-secao" name="secao" defaultValue={categoria ?? ''} className={CAMPO}>
            <option value="">Todas</option>
            {CATEGORIAS.map((c) => (
              <option key={c} value={c}>
                {SECOES_DA_TRANSPARENCIA[c].titulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-40">
          <label htmlFor="filtro-situacao" className="text-sm font-medium">
            Situação
          </label>
          <select key={situacao ?? ''} id="filtro-situacao" name="situacao" defaultValue={situacao ?? ''} className={CAMPO}>
            <option value="">Todas</option>
            {FILTRO_DE_PUBLICACAO.map((s) => (
              <option key={s.valor} value={s.valor}>
                {s.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-64">
          <label htmlFor="filtro-busca" className="text-sm font-medium">
            Título ou referência
          </label>
          <input key={termo} id="filtro-busca" name="busca" type="search" defaultValue={termo} className={CAMPO} />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-md border border-gray-500 bg-white px-4 py-2 font-medium hover:bg-gray-100 focus:outline-2 focus:outline-offset-2 focus:outline-blue-800"
          >
            Filtrar
          </button>
          {filtrando ? (
            <Link href="/transparencia" className={CLASSE_LINK}>
              Limpar
            </Link>
          ) : null}
        </div>
      </form>

      <p role="status" className="mt-6 text-gray-700">
        {resultado.total === 0
          ? filtrando
            ? 'Nenhum item com esses filtros.'
            : 'Nenhum item ainda. Comece pelo botão “Novo item”.'
          : `${resultado.total} ${resultado.total === 1 ? 'item' : 'itens'}.`}
      </p>

      {resultado.itens.length > 0 ? (
        <div className="mt-4 overflow-x-auto rounded-md border border-gray-300 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Itens de transparência, na ordem em que aparecem no portal</caption>
            <thead className="bg-gray-100">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Item
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Seção
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Tipo
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Situação
                </th>
              </tr>
            </thead>
            <tbody>
              {resultado.itens.map((item) => (
                <tr key={item.id} className="border-t border-gray-200 align-top">
                  <td className="px-4 py-3">
                    <Link href={`/transparencia/${item.id}`} className={`font-medium ${CLASSE_LINK}`}>
                      {item.titulo}
                    </Link>
                    {item.referencia ? <span className="block text-gray-700">{item.referencia}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-gray-700">{SECOES_DA_TRANSPARENCIA[item.categoria].titulo}</td>
                  <td className="px-4 py-3 text-gray-700">{item.arquivoId ? 'PDF enviado' : 'Link'}</td>
                  <td className="px-4 py-3">
                    <EtiquetaDePublicacao publicado={item.publicado} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <Paginacao
        pagina={resultado.pagina}
        totalDePaginas={resultado.totalDePaginas}
        caminho="/transparencia"
        parametros={{ secao: categoria, situacao, busca: termo }}
      />
    </>
  );
}
