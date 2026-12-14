import {
  CANAL_DO_ESIC,
  DECISAO_DO_RECURSO,
  formatarProtocolo,
  listarPedidos,
  SITUACAO_DO_PEDIDO,
  SITUACOES_DO_PEDIDO_EM_ABERTO,
} from '@portal/db';
import { diaNoFuso, fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Paginacao } from '@/components/Paginacao';
import { Aviso, CLASSE_LINK, Etiqueta, CLASSE_LINK_DA_LISTA, CLASSE_BOTAO, VARIANTES_DO_BOTAO, EstadoVazio, LinkLimparFiltros, ContagemDaLista } from '@/components/ui';
import {
  PRAZOS_DO_PEDIDO_NA_CAIXA,
  prazoDoPedidoDoParametro,
  SITUACOES_DO_PEDIDO_NA_CAIXA,
  situacaoDoPedidoDoParametro,
  tomDoPedido,
} from '@/lib/esic';
import { dataHora, paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao, obterModulosNoPainel, podeAtenderEsic } from '@/lib/orgao';
import { situacaoDoPrazo } from '@/lib/ouvidoria';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

// A mesma checagem da página: para quem não pode, nem o título aparece (404).
export async function generateMetadata(): Promise<Metadata> {
  const { papel } = await exigirOrgaoAtivo();
  return podeAtenderEsic(papel) ? { title: 'e-SIC' } : {};
}

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = 'mt-1 block w-full rounded-md border border-linha-forte bg-white px-3 py-2 text-tinta';
const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

/** Trecho do pedido para a lista: a primeira linha, cortada. */
function trecho(texto: string): string {
  const linha = texto.replace(/\s+/g, ' ').trim();
  return linha.length > 140 ? `${linha.slice(0, 139)}…` : linha;
}

export default async function CaixaDoEsic({ searchParams }: PaginaProps) {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderEsic(papel)) notFound();

  const busca = await searchParams;
  const situacao = situacaoDoPedidoDoParametro(textoDoParametro(busca.situacao));
  const prazo = prazoDoPedidoDoParametro(textoDoParametro(busca.prazo));
  const texto = (textoDoParametro(busca.busca) ?? '').trim().slice(0, 100);

  const [marca, modulos] = await Promise.all([obterMarcaDoOrgao(orgaoId), obterModulosNoPainel(orgaoId)]);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const hoje = diaNoFuso(new Date(), fuso);
  const resultado = await listarPedidos(orgaoId, { situacao, prazo, busca: texto || null }, hoje, paginaDoParametro(busca.pagina));
  const filtrando = situacao !== 'abertos' || Boolean(prazo || texto);
  const formulario = marca ? enderecoNaVitrine(marca.slug, '/e-sic') : null;

  return (
    <>
      <h1 className="titulo-da-pagina">e-SIC</h1>
      <p className="mt-2 text-tinta-suave">
        Pedidos de acesso à informação feitos pelo portal (Lei 12.527/2011). A resposta sai em até 20 dias, prorrogáveis por
        mais 10; o cidadão pode recorrer em 10 dias, e a autoridade superior decide em 5.
        {formulario ? (
          <>
            {' '}
            <a href={formulario} className={CLASSE_LINK}>
              Ver o formulário no portal
            </a>
          </>
        ) : null}
      </p>
      {modulos.esic.modo === 'EXTERNO' && modulos.esic.link ? (
        <div className="mt-4 max-w-3xl">
          <Aviso tipo="info">
            O e-SIC deste órgão agora funciona em outro sistema ({new URL(modulos.esic.link).host}), e o portal leva o
            cidadão até lá. Aqui ficam os pedidos recebidos pelo portal antes da mudança, com os recursos, que ainda precisam
            de resposta no prazo.
          </Aviso>
        </div>
      ) : null}

      {/* `key` com o valor da URL: "Limpar" navega sem recarregar, e só remontando o campo ele volta ao padrão. */}
      <form action="/e-sic" aria-label="Filtrar pedidos" className="mt-6 flex flex-wrap items-end gap-4 cartao p-4">
        <div className="min-w-0 grow basis-48">
          <label htmlFor="filtro-situacao" className="text-sm font-medium">
            Situação
          </label>
          <select key={situacao} id="filtro-situacao" name="situacao" defaultValue={situacao} className={CAMPO}>
            {SITUACOES_DO_PEDIDO_NA_CAIXA.map((s) => (
              <option key={s.valor} value={s.valor}>
                {s.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-48">
          <label htmlFor="filtro-prazo" className="text-sm font-medium">
            Prazo
          </label>
          <select key={prazo ?? ''} id="filtro-prazo" name="prazo" defaultValue={prazo ?? ''} className={CAMPO}>
            <option value="">Todos</option>
            {PRAZOS_DO_PEDIDO_NA_CAIXA.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-64">
          <label htmlFor="filtro-busca" className="text-sm font-medium">
            Protocolo, pedido ou nome
          </label>
          <input key={texto} id="filtro-busca" name="busca" type="search" defaultValue={texto} className={CAMPO} />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-md border border-linha-forte bg-white px-4 py-2 font-medium hover:bg-papel focus:outline-2 focus:outline-offset-2 focus:outline-marca"
          >
            Filtrar
          </button>
          {filtrando ? (
            <Link href="/e-sic" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.fantasma}`}>
              Limpar
            </Link>
          ) : null}
        </div>
      </form>

      {resultado.total === 0 ? (
        <EstadoVazio
          icone="informacao"
          titulo={filtrando ? 'Nenhum pedido com esses filtros.' : 'Nenhum pedido em aberto.'}
          acao={filtrando ? <LinkLimparFiltros href="/e-sic" /> : undefined}
        >
          {filtrando ? 'Tente outra situação ou prazo.' : 'Tudo respondido. Os novos pedidos de acesso à informação aparecem aqui.'}
        </EstadoVazio>
      ) : (
        <ContagemDaLista>{`${resultado.total} ${resultado.total === 1 ? 'pedido' : 'pedidos'}.`}</ContagemDaLista>
      )}

      {resultado.itens.length > 0 ? (
        <div className="mt-4 overflow-x-auto cartao">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              {situacao === 'abertos'
                ? 'Pedidos em aberto, dos que vencem antes aos que vencem depois'
                : situacao === 'em-recurso'
                  ? 'Pedidos com recurso a decidir, pelo prazo do recurso'
                  : 'Pedidos, dos mais recentes aos mais antigos'}
            </caption>
            <thead className="cabecalho-da-tabela">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Protocolo
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Pedido
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Recebido em
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Prazo
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Situação
                </th>
              </tr>
            </thead>
            <tbody>
              {resultado.itens.map((p) => {
                const aberto = SITUACOES_DO_PEDIDO_EM_ABERTO.includes(p.situacao);
                const recursoPendente = p.recurso && !p.recurso.respondidoEm ? p.recurso : null;
                const noPrazo = aberto
                  ? situacaoDoPrazo(p.prazo, hoje)
                  : recursoPendente
                    ? situacaoDoPrazo(recursoPendente.prazo, hoje)
                    : null;
                return (
                  <tr key={p.id} className="border-t border-linha align-top transition-colors hover:bg-papel">
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link href={`/e-sic/${p.id}`} className={`font-mono ${CLASSE_LINK_DA_LISTA}`}>
                        {formatarProtocolo(p.ano, p.numero, CANAL_DO_ESIC)}
                      </Link>
                      <span className="block text-tinta-suave">{p.nome}</span>
                    </td>
                    <td className="px-4 py-3 text-tinta">{trecho(p.pedido)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">{dataHora(p.recebidoEm, fuso)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">
                      {recursoPendente ? `Recurso: ${DATA.format(recursoPendente.prazo)}` : DATA.format(p.prazo)}
                      {aberto && p.prorrogadoEm ? ' (prorrogado)' : ''}
                      {noPrazo ? (
                        <span className="mt-1 block">
                          <Etiqueta tom={noPrazo.tom}>{noPrazo.texto}</Etiqueta>
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Etiqueta tom={recursoPendente ? 'ambar' : tomDoPedido(p.situacao)}>
                        {recursoPendente ? 'Recurso a decidir' : SITUACAO_DO_PEDIDO[p.situacao]}
                      </Etiqueta>
                      {p.recurso?.decisao ? <span className="mt-1 block text-tinta-suave">{DECISAO_DO_RECURSO[p.recurso.decisao].rotulo}</span> : null}
                      {p.responsavelNome ? <span className="mt-1 block text-tinta-suave">{p.responsavelNome}</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <Paginacao
        pagina={resultado.pagina}
        totalDePaginas={resultado.totalDePaginas}
        caminho="/e-sic"
        parametros={{ situacao: situacao === 'abertos' ? null : situacao, prazo, busca: texto }}
      />
    </>
  );
}
