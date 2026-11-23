import { listarCategoriasDoPainel, listarNoticiasDoPainel, type SituacaoDaNoticia, situacaoDaNoticia } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Paginacao } from '@/components/Paginacao';
import { Aviso, CLASSE_LINK, CLASSE_LINK_BOTAO, CLASSE_BOTAO, VARIANTES_DO_BOTAO, CLASSE_CAMPO } from '@/components/ui';
import { dataHora, paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { SITUACOES } from '@/lib/noticias';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { EtiquetaDaSituacao } from './SituacaoDaNoticia';

export const metadata: Metadata = { title: 'Notícias' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = `mt-1.5 ${CLASSE_CAMPO}`;

export default async function Noticias({ searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const busca = await searchParams;
  const situacaoNaUrl = textoDoParametro(busca.situacao);
  const situacao = SITUACOES.some((s) => s.valor === situacaoNaUrl) ? (situacaoNaUrl as SituacaoDaNoticia) : null;
  const categoriaId = textoDoParametro(busca.categoria) || null;
  const titulo = (textoDoParametro(busca.busca) ?? '').trim().slice(0, 100);

  const [resultado, categorias, marca] = await Promise.all([
    listarNoticiasDoPainel(orgaoId, { situacao, categoriaId, busca: titulo || null }, paginaDoParametro(busca.pagina)),
    listarCategoriasDoPainel(orgaoId),
    obterMarcaDoOrgao(orgaoId),
  ]);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const filtrando = Boolean(situacao || categoriaId || titulo);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="titulo-da-pagina">Notícias</h1>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/noticias/categorias" className={CLASSE_LINK}>
            Categorias
          </Link>
          <Link href="/noticias/nova" className={CLASSE_LINK_BOTAO}>
            Nova notícia
          </Link>
        </div>
      </div>

      {textoDoParametro(busca.excluida) ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">Notícia excluída. O texto completo ficou guardado no histórico.</Aviso>
        </div>
      ) : null}

      {/* `key` com o valor da URL: "Limpar" navega sem recarregar, e só remontando o campo ele volta ao padrão. */}
      <form action="/noticias" aria-label="Filtrar notícias" className="mt-6 grid gap-4 cartao p-4 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end">
        <div>
          <label htmlFor="filtro-situacao" className="text-sm font-medium">
            Situação
          </label>
          <select key={situacao ?? ''} id="filtro-situacao" name="situacao" defaultValue={situacao ?? ''} className={CAMPO}>
            <option value="">Todas</option>
            {SITUACOES.map((s) => (
              <option key={s.valor} value={s.valor}>
                {s.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filtro-categoria" className="text-sm font-medium">
            Categoria
          </label>
          <select key={categoriaId ?? ''} id="filtro-categoria" name="categoria" defaultValue={categoriaId ?? ''} className={CAMPO}>
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filtro-busca" className="text-sm font-medium">
            Título
          </label>
          <input key={titulo} id="filtro-busca" name="busca" type="search" defaultValue={titulo} className={CAMPO} />
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}>
            Filtrar
          </button>
          {filtrando ? (
            <Link href="/noticias" className={CLASSE_LINK}>
              Limpar
            </Link>
          ) : null}
        </div>
      </form>

      <p role="status" className="mt-6 text-tinta-suave">
        {resultado.total === 0
          ? filtrando
            ? 'Nenhuma notícia com esses filtros.'
            : 'Nenhuma notícia ainda. Comece pelo botão “Nova notícia”.'
          : `${resultado.total} ${resultado.total === 1 ? 'notícia' : 'notícias'}.`}
      </p>

      {resultado.itens.length > 0 ? (
        <div className="mt-4 overflow-x-auto cartao">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Notícias do órgão, das alteradas por último às mais antigas</caption>
            <thead className="border-b border-linha bg-papel text-xs tracking-[0.06em] text-tinta-fraca uppercase">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Título
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Situação
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Categoria
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Publicação
                </th>
              </tr>
            </thead>
            <tbody>
              {resultado.itens.map((noticia) => (
                <tr key={noticia.id} className="border-t border-linha transition-colors hover:bg-papel">
                  <td className="px-4 py-3">
                    <Link href={`/noticias/${noticia.id}`} className={`font-medium ${CLASSE_LINK}`}>
                      {noticia.titulo}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <EtiquetaDaSituacao situacao={situacaoDaNoticia(noticia)} />
                  </td>
                  <td className="px-4 py-3 text-tinta-suave">{noticia.categoria?.nome ?? '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">
                    {noticia.publicadaEm ? dataHora(noticia.publicadaEm, fuso) : '—'}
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
        caminho="/noticias"
        parametros={{ situacao, categoria: categoriaId, busca: titulo }}
      />
    </>
  );
}
