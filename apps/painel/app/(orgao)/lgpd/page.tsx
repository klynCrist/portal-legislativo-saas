import {
  CANAL_DA_LGPD,
  DECISAO_DA_SOLICITACAO,
  DIREITO_DO_TITULAR,
  type DireitoDoTitular,
  formatarProtocolo,
  listarSolicitacoes,
  PRAZO_DA_LGPD_DIAS,
  SITUACAO_DA_SOLICITACAO,
  SITUACOES_DA_SOLICITACAO_EM_ABERTO,
} from '@portal/db';
import { diaNoFuso, fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Paginacao } from '@/components/Paginacao';
import { CLASSE_LINK, Etiqueta, CLASSE_LINK_DA_LISTA, CLASSE_BOTAO, VARIANTES_DO_BOTAO, EstadoVazio, LinkLimparFiltros, ContagemDaLista } from '@/components/ui';
import { dataHora, paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import {
  direitoDoParametro,
  PRAZOS_DA_SOLICITACAO_NA_CAIXA,
  prazoDaSolicitacaoDoParametro,
  SITUACOES_DA_SOLICITACAO_NA_CAIXA,
  situacaoDaSolicitacaoDoParametro,
  tomDaSolicitacao,
} from '@/lib/lgpd';
import { obterMarcaDoOrgao, podeAtenderLgpd } from '@/lib/orgao';
import { situacaoDoPrazo } from '@/lib/ouvidoria';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

// A mesma checagem da página: para quem não pode, nem o título aparece (404).
export async function generateMetadata(): Promise<Metadata> {
  const { papel } = await exigirOrgaoAtivo();
  return podeAtenderLgpd(papel) ? { title: 'LGPD: solicitações do titular' } : {};
}

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = 'mt-1 block w-full rounded-md border border-linha-forte bg-white px-3 py-2 text-tinta';
const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

export default async function CaixaDaLgpd({ searchParams }: PaginaProps) {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderLgpd(papel)) notFound();

  const busca = await searchParams;
  const situacao = situacaoDaSolicitacaoDoParametro(textoDoParametro(busca.situacao));
  const prazo = prazoDaSolicitacaoDoParametro(textoDoParametro(busca.prazo));
  const direito = direitoDoParametro(textoDoParametro(busca.direito));
  const texto = (textoDoParametro(busca.busca) ?? '').trim().slice(0, 100);

  const marca = await obterMarcaDoOrgao(orgaoId);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const hoje = diaNoFuso(new Date(), fuso);
  // Filtro de prazo só existe nas em aberto: com ele, a situação vira "em aberto".
  const situacaoEfetiva = prazo ? 'abertas' : situacao;
  const resultado = await listarSolicitacoes(
    orgaoId,
    { situacao: situacaoEfetiva, prazo, direito, busca: texto || null },
    hoje,
    paginaDoParametro(busca.pagina),
  );
  const filtrando = situacaoEfetiva !== 'abertas' || Boolean(prazo || direito || texto);
  const formulario = marca ? enderecoNaVitrine(marca.slug, '/privacidade/solicitacao') : null;

  return (
    <>
      <h1 className="titulo-da-pagina">LGPD: solicitações do titular</h1>
      <p className="mt-2 text-tinta-suave">
        Pedidos sobre dados pessoais feitos pelo portal (Lei 13.709/2018, art. 18): confirmação e acesso, correção,
        eliminação e outros direitos. A resposta sai em até {PRAZO_DA_LGPD_DIAS} dias (art. 19).
        {formulario ? (
          <>
            {' '}
            <a href={formulario} className={CLASSE_LINK}>
              Ver o formulário no portal
            </a>
          </>
        ) : null}
      </p>

      {/* `key` com o valor da URL: "Limpar" navega sem recarregar, e só remontando o campo ele volta ao padrão. */}
      <form action="/lgpd" aria-label="Filtrar solicitações" className="mt-6 flex flex-wrap items-end gap-4 cartao p-4">
        <div className="min-w-0 grow basis-40">
          <label htmlFor="filtro-situacao" className="text-sm font-medium">
            Situação
          </label>
          <select key={situacaoEfetiva} id="filtro-situacao" name="situacao" defaultValue={situacaoEfetiva} className={CAMPO}>
            {SITUACOES_DA_SOLICITACAO_NA_CAIXA.map((s) => (
              <option key={s.valor} value={s.valor}>
                {s.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-40">
          <label htmlFor="filtro-prazo" className="text-sm font-medium">
            Prazo
          </label>
          <select key={prazo ?? ''} id="filtro-prazo" name="prazo" defaultValue={prazo ?? ''} className={CAMPO}>
            <option value="">Todos</option>
            {PRAZOS_DA_SOLICITACAO_NA_CAIXA.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-56">
          <label htmlFor="filtro-direito" className="text-sm font-medium">
            Pedido
          </label>
          <select key={direito ?? ''} id="filtro-direito" name="direito" defaultValue={direito ?? ''} className={CAMPO}>
            <option value="">Todos</option>
            {(Object.keys(DIREITO_DO_TITULAR) as DireitoDoTitular[]).map((valor) => (
              <option key={valor} value={valor}>
                {DIREITO_DO_TITULAR[valor].rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-56">
          <label htmlFor="filtro-busca" className="text-sm font-medium">
            Protocolo ou nome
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
            <Link href="/lgpd" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.fantasma}`}>
              Limpar
            </Link>
          ) : null}
        </div>
      </form>

      {resultado.total === 0 ? (
        <EstadoVazio
          icone="escudo"
          titulo={filtrando ? 'Nenhuma solicitação com esses filtros.' : 'Nenhuma solicitação em aberto.'}
          acao={filtrando ? <LinkLimparFiltros href="/lgpd" /> : undefined}
        >
          {filtrando ? 'Tente outra situação, prazo ou pedido.' : 'Tudo respondido. As novas solicitações dos titulares aparecem aqui.'}
        </EstadoVazio>
      ) : (
        <ContagemDaLista>{`${resultado.total} ${resultado.total === 1 ? 'solicitação' : 'solicitações'}.`}</ContagemDaLista>
      )}

      {resultado.itens.length > 0 ? (
        <div className="mt-4 overflow-x-auto cartao">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              {situacaoEfetiva === 'abertas'
                ? 'Solicitações em aberto, das que vencem antes às que vencem depois'
                : 'Solicitações, das mais recentes às mais antigas'}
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
                  Recebida em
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
              {resultado.itens.map((s) => {
                const aberta = SITUACOES_DA_SOLICITACAO_EM_ABERTO.includes(s.situacao);
                const noPrazo = aberta ? situacaoDoPrazo(s.prazo, hoje) : null;
                return (
                  <tr key={s.id} className="border-t border-linha align-top transition-colors hover:bg-papel">
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link href={`/lgpd/${s.id}`} className={`font-mono ${CLASSE_LINK_DA_LISTA}`}>
                        {formatarProtocolo(s.ano, s.numero, CANAL_DA_LGPD)}
                      </Link>
                      <span className="block text-tinta-suave">{s.nome}</span>
                    </td>
                    <td className="px-4 py-3 text-tinta">{DIREITO_DO_TITULAR[s.direito].rotulo}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">{dataHora(s.recebidaEm, fuso)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">
                      {DATA.format(s.prazo)}
                      {noPrazo ? (
                        <span className="mt-1 block">
                          <Etiqueta tom={noPrazo.tom}>{noPrazo.texto}</Etiqueta>
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Etiqueta tom={tomDaSolicitacao(s.situacao)}>{SITUACAO_DA_SOLICITACAO[s.situacao]}</Etiqueta>
                      {s.decisao ? <span className="mt-1 block text-tinta-suave">{DECISAO_DA_SOLICITACAO[s.decisao].rotulo}</span> : null}
                      {s.responsavelNome ? <span className="mt-1 block text-tinta-suave">{s.responsavelNome}</span> : null}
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
        caminho="/lgpd"
        parametros={{ situacao: situacaoEfetiva === 'abertas' ? null : situacaoEfetiva, prazo, direito, busca: texto }}
      />
    </>
  );
}
