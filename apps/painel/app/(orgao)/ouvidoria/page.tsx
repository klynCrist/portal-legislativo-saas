import { CANAL_DA_OUVIDORIA, formatarProtocolo, listarManifestacoes, SITUACAO_DA_MANIFESTACAO, SITUACOES_EM_ABERTO, TIPO_DE_MANIFESTACAO } from '@portal/db';
import { diaNoFuso, fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Paginacao } from '@/components/Paginacao';
import { Aviso, CLASSE_LINK, Etiqueta, CLASSE_BOTAO, VARIANTES_DO_BOTAO, CLASSE_CAMPO, CLASSE_LINK_DA_LISTA, EstadoVazio, LinkLimparFiltros, ContagemDaLista } from '@/components/ui';
import { dataHora, paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao, obterModulosNoPainel, podeAtenderOuvidoria } from '@/lib/orgao';
import {
  PRAZOS_NA_CAIXA,
  prazoNaCaixaDoParametro,
  SITUACOES_NA_CAIXA,
  situacaoDoPrazo,
  situacaoNaCaixaDoParametro,
  TIPOS_DE_MANIFESTACAO,
  tipoDoParametro,
  tomDaSituacao,
} from '@/lib/ouvidoria';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

// A mesma checagem da página: para quem não pode, nem o título aparece (404).
export async function generateMetadata(): Promise<Metadata> {
  const { papel } = await exigirOrgaoAtivo();
  return podeAtenderOuvidoria(papel) ? { title: 'Ouvidoria' } : {};
}

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = `mt-1.5 ${CLASSE_CAMPO}`;
const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

export default async function CaixaDaOuvidoria({ searchParams }: PaginaProps) {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderOuvidoria(papel)) notFound();

  const busca = await searchParams;
  const situacao = situacaoNaCaixaDoParametro(textoDoParametro(busca.situacao));
  const prazo = prazoNaCaixaDoParametro(textoDoParametro(busca.prazo));
  const tipo = tipoDoParametro(textoDoParametro(busca.tipo));
  const texto = (textoDoParametro(busca.busca) ?? '').trim().slice(0, 100);

  const [marca, modulos] = await Promise.all([obterMarcaDoOrgao(orgaoId), obterModulosNoPainel(orgaoId)]);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const hoje = diaNoFuso(new Date(), fuso);
  // Filtro de prazo só existe nas em aberto: com ele, a situação vira "em aberto".
  const situacaoEfetiva = prazo ? 'abertas' : situacao;
  const resultado = await listarManifestacoes(
    orgaoId,
    { situacao: situacaoEfetiva, prazo, tipo, busca: texto || null },
    hoje,
    paginaDoParametro(busca.pagina),
  );
  const filtrando = situacaoEfetiva !== 'abertas' || Boolean(prazo || tipo || texto);
  const formulario = marca ? enderecoNaVitrine(marca.slug, '/ouvidoria') : null;

  return (
    <>
      <h1 className="titulo-da-pagina">Ouvidoria</h1>
      <p className="mt-2 text-tinta-suave">
        Manifestações enviadas pelo portal (Lei 13.460/2017). O prazo da resposta é de 30 dias, prorrogável uma vez por mais
        30, com justificativa.
        {formulario ? (
          <>
            {' '}
            <a href={formulario} className={CLASSE_LINK}>
              Ver o formulário no portal
            </a>
          </>
        ) : null}
      </p>
      {modulos.ouvidoria.modo === 'EXTERNO' && modulos.ouvidoria.link ? (
        <div className="mt-4 max-w-3xl">
          <Aviso tipo="info">
            A Ouvidoria deste órgão agora funciona em outro sistema ({new URL(modulos.ouvidoria.link).host}), e o portal leva
            o cidadão até lá. Aqui ficam as manifestações recebidas pelo portal antes da mudança, que ainda precisam de
            resposta no prazo.
          </Aviso>
        </div>
      ) : null}

      {/* `key` com o valor da URL: "Limpar" navega sem recarregar, e só remontando o campo ele volta ao padrão. */}
      <form action="/ouvidoria" aria-label="Filtrar manifestações" className="mt-6 flex flex-wrap items-end gap-4 cartao p-4">
        <div className="min-w-0 grow basis-40">
          <label htmlFor="filtro-situacao" className="text-sm font-medium">
            Situação
          </label>
          <select key={situacaoEfetiva} id="filtro-situacao" name="situacao" defaultValue={situacaoEfetiva} className={CAMPO}>
            {SITUACOES_NA_CAIXA.map((s) => (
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
            {PRAZOS_NA_CAIXA.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-40">
          <label htmlFor="filtro-tipo" className="text-sm font-medium">
            Tipo
          </label>
          <select key={tipo ?? ''} id="filtro-tipo" name="tipo" defaultValue={tipo ?? ''} className={CAMPO}>
            <option value="">Todos</option>
            {TIPOS_DE_MANIFESTACAO.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-64">
          <label htmlFor="filtro-busca" className="text-sm font-medium">
            Protocolo ou assunto
          </label>
          <input key={texto} id="filtro-busca" name="busca" type="search" defaultValue={texto} className={CAMPO} />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}
          >
            Filtrar
          </button>
          {filtrando ? (
            <Link href="/ouvidoria" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.fantasma}`}>
              Limpar
            </Link>
          ) : null}
        </div>
      </form>

      {resultado.total === 0 ? (
        <EstadoVazio
          icone="balao"
          titulo={filtrando ? 'Nenhuma manifestação com esses filtros.' : 'Nenhuma manifestação em aberto.'}
          acao={filtrando ? <LinkLimparFiltros href="/ouvidoria" /> : undefined}
        >
          {filtrando ? 'Tente outra situação, prazo ou tipo.' : 'Tudo respondido. As novas manifestações enviadas pelo portal aparecem aqui.'}
        </EstadoVazio>
      ) : (
        <ContagemDaLista>{`${resultado.total} ${resultado.total === 1 ? 'manifestação' : 'manifestações'}.`}</ContagemDaLista>
      )}

      {resultado.itens.length > 0 ? (
        <div className="mt-4 overflow-x-auto cartao">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              {situacaoEfetiva === 'abertas'
                ? 'Manifestações em aberto, das que vencem antes às que vencem depois'
                : 'Manifestações, das mais recentes às mais antigas'}
            </caption>
            <thead className="cabecalho-da-tabela">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Protocolo
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Assunto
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
              {resultado.itens.map((m) => {
                const aberta = SITUACOES_EM_ABERTO.includes(m.situacao);
                const noPrazo = situacaoDoPrazo(m.prazo, hoje);
                return (
                  <tr key={m.id} className="border-t border-linha transition-colors hover:bg-stone-50 align-top">
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link href={`/ouvidoria/${m.id}`} className={`font-mono ${CLASSE_LINK_DA_LISTA}`}>
                        {formatarProtocolo(m.ano, m.numero, CANAL_DA_OUVIDORIA)}
                      </Link>
                      <span className="block text-tinta-suave">{TIPO_DE_MANIFESTACAO[m.tipo].rotulo}</span>
                    </td>
                    <td className="px-4 py-3">
                      {m.assunto}
                      {m.anonima ? <span className="block text-tinta-suave">Sem identificação</span> : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">{dataHora(m.recebidaEm, fuso)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">
                      {DATA.format(m.prazo)}
                      {m.prorrogadaEm ? ' (prorrogado)' : ''}
                      {aberta ? (
                        <span className="mt-1 block">
                          <Etiqueta tom={noPrazo.tom}>{noPrazo.texto}</Etiqueta>
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Etiqueta tom={tomDaSituacao(m.situacao)}>{SITUACAO_DA_MANIFESTACAO[m.situacao]}</Etiqueta>
                      {m.responsavelNome ? <span className="mt-1 block text-tinta-suave">{m.responsavelNome}</span> : null}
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
        caminho="/ouvidoria"
        parametros={{ situacao: situacaoEfetiva === 'abertas' ? null : situacaoEfetiva, prazo, tipo, busca: texto }}
      />
    </>
  );
}
