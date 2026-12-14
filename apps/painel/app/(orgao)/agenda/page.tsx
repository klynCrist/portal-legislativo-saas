import { listarEventosDoPainel } from '@portal/db';
import { fusoDaUf, inicioDoDiaNoFuso } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Paginacao } from '@/components/Paginacao';
import { Aviso, EtiquetaDePublicacao, CLASSE_BOTAO, VARIANTES_DO_BOTAO, CLASSE_CAMPO, CLASSE_LINK_DA_LISTA, EstadoVazio, LinkDeCriar, LinkLimparFiltros, ContagemDaLista } from '@/components/ui';
import { PERIODOS, periodoDoParametro } from '@/lib/agenda';
import { dataHora, paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { FILTRO_DE_PUBLICACAO, situacaoDoParametro } from '@/lib/publicacao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Agenda' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = `mt-1.5 ${CLASSE_CAMPO}`;

export default async function Agenda({ searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const busca = await searchParams;
  const periodo = periodoDoParametro(textoDoParametro(busca.periodo));
  const situacao = situacaoDoParametro(textoDoParametro(busca.situacao));
  const titulo = (textoDoParametro(busca.busca) ?? '').trim().slice(0, 100);

  const marca = await obterMarcaDoOrgao(orgaoId);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const resultado = await listarEventosDoPainel(
    orgaoId,
    { periodo, situacao, busca: titulo || null },
    inicioDoDiaNoFuso(new Date(), fuso),
    paginaDoParametro(busca.pagina),
  );
  const filtrando = periodo !== 'proximos' || Boolean(situacao || titulo);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="titulo-da-pagina">Agenda</h1>
        <LinkDeCriar href="/agenda/novo">Novo evento</LinkDeCriar>
      </div>
      <p className="mt-1.5 text-tinta-suave">Sessões, audiências públicas, reuniões de comissão e outros eventos da Câmara.</p>

      {textoDoParametro(busca.excluido) ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">Evento excluído. Os dados ficaram guardados no histórico.</Aviso>
        </div>
      ) : null}

      {/* `key` com o valor da URL: "Limpar" navega sem recarregar, e só remontando o campo ele volta ao padrão. */}
      <form action="/agenda" aria-label="Filtrar eventos" className="mt-6 flex flex-wrap items-end gap-4 cartao p-4">
        <div className="min-w-0 grow basis-48">
          <label htmlFor="filtro-periodo" className="text-sm font-medium">
            Quando
          </label>
          <select key={periodo} id="filtro-periodo" name="periodo" defaultValue={periodo} className={CAMPO}>
            {PERIODOS.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-48">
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
            Título
          </label>
          <input key={titulo} id="filtro-busca" name="busca" type="search" defaultValue={titulo} className={CAMPO} />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}
          >
            Filtrar
          </button>
          {filtrando ? (
            <Link href="/agenda" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.fantasma}`}>
              Limpar
            </Link>
          ) : null}
        </div>
      </form>

      {resultado.total === 0 ? (
        <EstadoVazio
          icone="calendario"
          titulo={filtrando ? 'Nenhum evento com esses filtros.' : 'Nenhum evento marcado de hoje em diante.'}
          acao={filtrando ? <LinkLimparFiltros href="/agenda" /> : <LinkDeCriar href="/agenda/novo">Novo evento</LinkDeCriar>}
        >
          {filtrando ? 'Tente outro período, situação ou título.' : 'Para ver os eventos que já passaram, escolha outro período no filtro “Quando”.'}
        </EstadoVazio>
      ) : (
        <ContagemDaLista>{`${resultado.total} ${resultado.total === 1 ? 'evento' : 'eventos'}.`}</ContagemDaLista>
      )}

      {resultado.itens.length > 0 ? (
        <div className="mt-4 overflow-x-auto cartao">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              {periodo === 'proximos' ? 'Eventos de hoje em diante, do mais próximo ao mais distante' : 'Eventos, do mais recente ao mais antigo'}
            </caption>
            <thead className="cabecalho-da-tabela">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Evento
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Início
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Local
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Situação
                </th>
              </tr>
            </thead>
            <tbody>
              {resultado.itens.map((evento) => (
                <tr key={evento.id} className="border-t border-linha transition-colors hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <Link href={`/agenda/${evento.id}`} className={CLASSE_LINK_DA_LISTA}>
                      {evento.titulo}
                    </Link>
                    {evento.tipo ? <span className="block text-tinta-suave">{evento.tipo}</span> : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">{dataHora(evento.inicio, fuso)}</td>
                  <td className="px-4 py-3 text-tinta-suave">{evento.local ?? '—'}</td>
                  <td className="px-4 py-3">
                    <EtiquetaDePublicacao publicado={evento.publicado} />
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
        caminho="/agenda"
        parametros={{ periodo: periodo === 'proximos' ? null : periodo, situacao, busca: titulo }}
      />
    </>
  );
}
