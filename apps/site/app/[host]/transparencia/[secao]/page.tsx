import {
  anosDaSecaoDaTransparencia,
  type CategoriaTransparencia,
  listarItensDaTransparencia,
  SECOES_DA_TRANSPARENCIA,
  secoesPublicadasDaTransparencia,
  termosDeBusca,
} from '@portal/db';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
import { ItemDaTransparencia } from '@/components/ItemDaTransparencia';
import { Paginacao } from '@/components/Paginacao';
import { PedidoDeInformacao } from '@/components/PedidoDeInformacao';
import { exigirOrgao } from '@/lib/orgao';
import { inteiroPositivo, textoDoParametro } from '@/lib/parametros';
import { CATEGORIAS_DA_TRANSPARENCIA, enderecoDaSecao, secaoDoEndereco } from '@/lib/transparencia';

interface PaginaProps {
  params: Promise<{ host: string; secao: string }>;
  searchParams: Promise<{ ano?: string | string[]; q?: string | string[]; pagina?: string | string[] }>;
}

const POR_PAGINA = 20;
const ROTULO = 'mb-1.5 block text-sm font-semibold text-tinta';
const NUMERO = new Intl.NumberFormat('pt-BR');

export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const categoria = secaoDoEndereco((await params).secao);
  if (!categoria) return {};
  const { titulo, descricao } = SECOES_DA_TRANSPARENCIA[categoria];
  return { title: `${titulo} – Transparência`, description: descricao };
}

function situacaoDaLista(total: number, filtrando: boolean): string {
  if (total === 0) return filtrando ? 'Nenhum item encontrado com esses filtros.' : 'Nenhum item publicado nesta seção ainda.';
  const itens = `${NUMERO.format(total)} ${total === 1 ? 'item' : 'itens'}`;
  if (filtrando) return `${itens} ${total === 1 ? 'encontrado' : 'encontrados'}.`;
  return `${itens} ${total === 1 ? 'publicado' : 'publicados'}.`;
}

/** As seções com item publicado (e a atual, mesmo vazia): leva de uma seção a outra sem voltar ao índice. */
function SecoesDaTransparencia({ atual, comItens }: { atual: CategoriaTransparencia; comItens: Set<CategoriaTransparencia> }) {
  const visiveis = CATEGORIAS_DA_TRANSPARENCIA.filter((categoria) => categoria === atual || comItens.has(categoria));
  return (
    <nav aria-labelledby="secoes-da-transparencia" className="nao-imprimir grow basis-64">
      <h2 id="secoes-da-transparencia" className="font-serif text-xl font-semibold text-tinta">
        Seções da transparência
      </h2>
      <ul className="mt-3 divide-y divide-linha border-y border-linha">
        {visiveis.map((categoria) => {
          const eAtual = categoria === atual;
          return (
            <li key={categoria}>
              <Link
                href={enderecoDaSecao(categoria)}
                aria-current={eAtual ? 'page' : undefined}
                className={`relative flex items-center justify-between gap-3 py-3 pl-4 font-semibold decoration-1 underline-offset-4 hover:underline ${
                  eAtual
                    ? 'text-tinta before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-destaque'
                    : 'text-primaria-forte'
                }`}
              >
                {SECOES_DA_TRANSPARENCIA[categoria].titulo}
                {eAtual ? null : <Icone nome="chevron-direita" className="size-4 text-tinta-fraca" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default async function SecaoDaTransparencia({ params, searchParams }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const categoria = secaoDoEndereco((await params).secao);
  if (!categoria) notFound();
  const { titulo, descricao } = SECOES_DA_TRANSPARENCIA[categoria];
  const caminho = enderecoDaSecao(categoria);

  const busca = await searchParams;
  const ano = inteiroPositivo(busca.ano);
  const q = (textoDoParametro(busca.q) ?? '').trim().slice(0, 100);
  const filtrando = Boolean(ano || q);

  const [secoes, anos, resultado] = await Promise.all([
    secoesPublicadasDaTransparencia(orgao.id),
    anosDaSecaoDaTransparencia(orgao.id, categoria),
    listarItensDaTransparencia(orgao.id, categoria, { ano, termos: termosDeBusca(q) }, inteiroPositivo(busca.pagina) ?? 1, POR_PAGINA),
  ]);
  if (resultado.total > 0 && resultado.pagina > resultado.totalDePaginas) notFound();
  const totalDaSecao = secoes.find((secao) => secao.categoria === categoria)?.total ?? 0;
  // O filtro aparece quando a lista passa de uma página (ou já está filtrada): com poucos itens, só atrapalha.
  const comFiltro = filtrando || totalDaSecao > POR_PAGINA;

  return (
    <>
      <CabecalhoDaPagina titulo={titulo} trilha={[{ href: '/transparencia', rotulo: 'Transparência' }]} descricao={<p>{descricao}</p>}>
        {comFiltro ? (
          // Cada campo tem `key` com o valor da URL: ao limpar os filtros, ele volta ao estado certo.
          <Form
            action={caminho}
            aria-label="Filtrar os itens da seção"
            className="nao-imprimir cartao flex flex-wrap items-end gap-4 p-4 shadow-cartao sm:p-5"
          >
            {anos.length > 0 ? (
              <div className="grow basis-32">
                <label htmlFor="filtro-ano" className={ROTULO}>
                  Ano
                </label>
                <select key={ano ?? ''} id="filtro-ano" name="ano" defaultValue={ano ?? ''} className="campo">
                  <option value="">Todos</option>
                  {anos.map((opcao) => (
                    <option key={opcao} value={opcao}>
                      {opcao}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="grow-[2] basis-72">
              <label htmlFor="filtro-texto" className={ROTULO}>
                Palavra-chave
              </label>
              <input
                key={q}
                id="filtro-texto"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Título, descrição ou período"
                className="campo"
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button type="submit" className="botao botao-primario">
                <Icone nome="busca" className="size-4" />
                Filtrar
              </button>
              {filtrando ? (
                <Link href={caminho} className="link text-sm font-semibold">
                  Limpar filtros
                </Link>
              ) : null}
            </div>
          </Form>
        ) : null}
      </CabecalhoDaPagina>

      <div className="flex flex-wrap items-start gap-x-12 gap-y-12">
        <div className="min-w-0 grow-[3] basis-[36rem]">
          <p role="status" className="text-sm font-semibold text-tinta-suave">
            {situacaoDaLista(resultado.total, filtrando)}
          </p>

          {resultado.itens.length > 0 ? (
            <ul className="mt-4 divide-y divide-linha border-y border-linha">
              {resultado.itens.map((item) => (
                <li key={item.id} className="py-5">
                  <ItemDaTransparencia item={item} />
                </li>
              ))}
            </ul>
          ) : null}

          <Paginacao
            pagina={resultado.pagina}
            totalDePaginas={resultado.totalDePaginas}
            caminho={caminho}
            parametros={{ ano: ano ? String(ano) : null, q }}
          />
        </div>

        <SecoesDaTransparencia atual={categoria} comItens={new Set(secoes.map((secao) => secao.categoria))} />
      </div>

      <PedidoDeInformacao />
    </>
  );
}
