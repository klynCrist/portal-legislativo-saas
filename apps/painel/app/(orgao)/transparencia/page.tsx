import { listarTransparenciaDoPainel, SECOES_DA_TRANSPARENCIA } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Paginacao } from '@/components/Paginacao';
import { Aviso, CLASSE_LINK, CLASSE_LINK_BOTAO, EtiquetaDePublicacao, CLASSE_BOTAO, VARIANTES_DO_BOTAO, CLASSE_CAMPO } from '@/components/ui';
import { paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { FILTRO_DE_PUBLICACAO, situacaoDoParametro } from '@/lib/publicacao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { CATEGORIAS, categoriaDoParametro } from '@/lib/transparencia';

export const metadata: Metadata = { title: 'Transparência' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = `mt-1.5 ${CLASSE_CAMPO}`;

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
        <h1 className="titulo-da-pagina">Transparência</h1>
        <Link href={categoria ? `/transparencia/novo?secao=${categoria}` : '/transparencia/novo'} className={CLASSE_LINK_BOTAO}>
          Novo item
        </Link>
      </div>
      <p className="mt-2 text-tinta-suave">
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
        className="mt-6 flex flex-wrap items-end gap-4 cartao p-4"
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
            className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}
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

      <p role="status" className="mt-6 text-tinta-suave">
        {resultado.total === 0
          ? filtrando
            ? 'Nenhum item com esses filtros.'
            : 'Nenhum item ainda. Comece pelo botão “Novo item”.'
          : `${resultado.total} ${resultado.total === 1 ? 'item' : 'itens'}.`}
      </p>

      {resultado.itens.length > 0 ? (
        <div className="mt-4 overflow-x-auto cartao">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Itens de transparência, na ordem em que aparecem no portal</caption>
            <thead className="border-b border-linha bg-papel text-xs tracking-[0.06em] text-tinta-fraca uppercase">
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
                <tr key={item.id} className="border-t border-linha transition-colors hover:bg-papel align-top">
                  <td className="px-4 py-3">
                    <Link href={`/transparencia/${item.id}`} className={`font-medium ${CLASSE_LINK}`}>
                      {item.titulo}
                    </Link>
                    {item.referencia ? <span className="block text-tinta-suave">{item.referencia}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-tinta-suave">{SECOES_DA_TRANSPARENCIA[item.categoria].titulo}</td>
                  <td className="px-4 py-3 text-tinta-suave">{item.arquivoId ? 'PDF enviado' : 'Link'}</td>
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
