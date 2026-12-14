import {
  buscar,
  buscarPaginasProprias,
  type ResultadosDaBusca,
  SECOES_DA_BUSCA,
  SECOES_DA_TRANSPARENCIA,
  type SecaoDaBusca,
  termosDeBusca,
} from '@portal/db';
import { ipDaRequisicao } from '@portal/ui';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { CampoDeBusca } from '@/components/CampoDeBusca';
import { Icone } from '@/components/Icone';
import { Paginacao } from '@/components/Paginacao';
import { enderecoNaAgenda, quandoAcontece } from '@/lib/agenda';
import { complementoDoLink, linkDoArquivo } from '@/lib/arquivos';
import { buscarPaginas } from '@/lib/busca';
import { dataCivil, dataPorExtenso, fusoDaUf } from '@/lib/datas';
import { enderecoDoDocumento, tituloDoDocumento } from '@/lib/documentos';
import { consumirUso } from '@/lib/limite';
import { exigirOrgao, type OrgaoDaVitrine } from '@/lib/orgao';
import { inteiroPositivo, textoDoParametro } from '@/lib/parametros';
import { TITULO_DA_SECAO_DA_BUSCA } from '@/lib/rotulos';
import { comMaiuscula } from '@/lib/texto';

// Resultado de busca não vai para o índice dos buscadores (evita páginas infinitas e duplicadas).
export const metadata: Metadata = { title: 'Busca', robots: { index: false, follow: true } };

const POR_SECAO = 5;
const POR_PAGINA = 10;
/** Buscas por minuto de um mesmo IP num órgão: folga para quem pagina, freio para robô. */
const BUSCAS_POR_MINUTO = 30;
const UM_MINUTO = 60 * 1000;
const LINK = 'link font-semibold';
const TITULO_DE_SECAO = 'font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta';

interface PaginaProps {
  params: Promise<{ host: string }>;
  searchParams: Promise<{ q?: string | string[]; secao?: string | string[]; pagina?: string | string[] }>;
}

function ehSecao(valor: string | undefined): valor is SecaoDaBusca {
  return (SECOES_DA_BUSCA as readonly string[]).includes(valor ?? '');
}

function enderecoDaBusca(q: string, secao?: SecaoDaBusca): string {
  const busca = new URLSearchParams({ q });
  if (secao) busca.set('secao', secao);
  return `/busca?${busca}`;
}

interface ResultadoProps {
  titulo: string;
  href: string;
  /** Link para outro site ou arquivo: `<a>` simples, sem navegação do Next. */
  externo?: boolean;
  detalhe?: string | null;
  texto?: string | null;
}

function Resultado({ titulo, href, externo, detalhe, texto }: ResultadoProps) {
  return (
    <article>
      <h3 className="text-lg leading-snug">
        {externo ? (
          <a href={href} className={LINK}>
            {titulo}
          </a>
        ) : (
          <Link href={href} className={LINK}>
            {titulo}
          </Link>
        )}
      </h3>
      {detalhe ? <p className="mt-0.5 text-sm text-tinta-fraca">{detalhe}</p> : null}
      {texto ? <p className="mt-1.5 text-tinta-suave">{texto}</p> : null}
    </article>
  );
}

function juntar(...partes: (string | null | undefined)[]): string {
  return partes.filter(Boolean).join(', ');
}

/** Os itens de uma seção, já como `<li>`. */
function ListaDaSecao({ secao, resultados, orgao }: { secao: SecaoDaBusca; resultados: ResultadosDaBusca; orgao: OrgaoDaVitrine }) {
  const fuso = fusoDaUf(orgao.uf);
  let itens: ResultadoProps[] = [];
  switch (secao) {
    case 'noticias':
      itens = (resultados.noticias?.itens ?? []).map((noticia) => ({
        titulo: noticia.titulo,
        href: `/noticias/${noticia.slug}`,
        detalhe: dataPorExtenso(noticia.publicadaEm, orgao.uf),
        texto: noticia.resumo,
      }));
      break;
    case 'documentos':
      itens = (resultados.documentos?.itens ?? []).map((documento) => ({
        titulo: tituloDoDocumento(documento),
        href: enderecoDoDocumento(documento),
        detalhe: juntar(dataCivil(documento.data), documento.situacao),
        texto: documento.ementa,
      }));
      break;
    case 'agenda':
      itens = (resultados.agenda?.itens ?? []).map((evento) => ({
        titulo: evento.titulo,
        href: enderecoNaAgenda(evento.inicio, fuso),
        detalhe: comMaiuscula(juntar(evento.tipo, quandoAcontece(evento.inicio, null, fuso))),
        texto: evento.local ? `Local: ${evento.local}` : null,
      }));
      break;
    case 'vereadores':
      itens = (resultados.vereadores?.itens ?? []).map((vereador) => ({
        titulo: vereador.nome,
        href: `/vereadores/${vereador.slug}`,
        detalhe: vereador.partido,
      }));
      break;
    case 'comissoes':
      itens = (resultados.comissoes?.itens ?? []).map((comissao) => ({
        titulo: comissao.nome,
        href: `/comissoes#comissao-${comissao.slug}`,
        texto: comissao.descricao,
      }));
      break;
    case 'transparencia':
      itens = (resultados.transparencia?.itens ?? []).flatMap((item) => {
        const link = linkDoArquivo(item.arquivo, item);
        if (!link) return [];
        return [
          {
            titulo: item.titulo,
            href: link.href,
            externo: true,
            detalhe: juntar(SECOES_DA_TRANSPARENCIA[item.categoria].titulo, complementoDoLink(link) ?? `site externo: ${link.href}`),
          },
        ];
      });
      break;
  }

  return (
    <ul className="mt-4 max-w-3xl divide-y divide-linha border-y border-linha">
      {itens.map((item) => (
        <li key={item.href} className="py-5">
          <Resultado {...item} />
        </li>
      ))}
    </ul>
  );
}

function quantidade(total: number): string {
  return `${total} ${total === 1 ? 'resultado' : 'resultados'}`;
}

export default async function Busca({ params, searchParams }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const busca = await searchParams;
  const q = (textoDoParametro(busca.q) ?? '').trim().slice(0, 100);
  const termos = termosDeBusca(q);
  const secaoNaUrl = textoDoParametro(busca.secao);
  const secao = ehSecao(secaoNaUrl) ? secaoNaUrl : null;
  const pagina = secao ? (inteiroPositivo(busca.pagina) ?? 1) : 1;
  // Cada busca consulta várias tabelas: acima do limite, nada vai ao banco.
  const muitasBuscas =
    termos.length > 0 &&
    !consumirUso(`busca:${orgao.id}:${ipDaRequisicao(await headers()) ?? 'sem-ip'}`, BUSCAS_POR_MINUTO, UM_MINUTO);

  const resultados: ResultadosDaBusca = muitasBuscas
    ? {}
    : secao
      ? await buscar(orgao.id, termos, [secao], POR_PAGINA, (pagina - 1) * POR_PAGINA)
      : await buscar(orgao.id, termos, SECOES_DA_BUSCA, POR_SECAO);
  // As páginas prontas do template e as que o órgão criou (Fase 8a), no mesmo grupo.
  const paginas = secao || muitasBuscas
    ? []
    : [
        ...buscarPaginas(termos).map(({ href, rotulo }) => ({ href, rotulo })),
        ...(await buscarPaginasProprias(orgao.id, termos)).map(({ slug, titulo }) => ({ href: `/${slug}`, rotulo: titulo })),
      ];
  const totalGeral = paginas.length + Object.values(resultados).reduce((soma, resultado) => soma + resultado.total, 0);
  const daSecao = secao ? resultados[secao] : undefined;
  if (!muitasBuscas && secao && pagina > 1 && (daSecao?.itens.length ?? 0) === 0) notFound();

  return (
    <>
      <CabecalhoDaPagina titulo="Busca">
        <CampoDeBusca
          id="busca-na-pagina"
          rotuloDoFormulario="Refinar a busca"
          rotulo="Buscar no portal"
          placeholder="Notícia, lei, vereador, comissão…"
          valor={q}
          grande
          className="max-w-2xl"
        />
      </CabecalhoDaPagina>

      {q === '' ? (
        <p className="max-w-3xl text-lg text-tinta-suave">
          Digite o que procura: o assunto de uma notícia, o número de uma lei, o nome de um vereador ou de uma comissão.
        </p>
      ) : termos.length === 0 ? (
        <p role="status" className="text-lg text-tinta-suave">
          Digite pelo menos uma palavra com duas letras ou mais.
        </p>
      ) : muitasBuscas ? (
        <p role="status" className="text-lg text-tinta-suave">
          Muitas buscas seguidas deste endereço. Aguarde um minuto e tente de novo.
        </p>
      ) : secao && daSecao ? (
        <>
          <p>
            <Link href={enderecoDaBusca(q)} className="link inline-flex items-center gap-1.5 text-sm font-semibold">
              <Icone nome="seta-esquerda" className="size-4" />
              Todos os resultados para “{q}”
            </Link>
          </p>
          <section aria-labelledby="titulo-secao" className="mt-6">
            <h2 id="titulo-secao" className={TITULO_DE_SECAO}>
              {TITULO_DA_SECAO_DA_BUSCA[secao]}
            </h2>
            <p role="status" className="mt-1 text-tinta-suave">
              {daSecao.total === 0 ? `Nenhum resultado para “${q}” nesta seção.` : `${quantidade(daSecao.total)} para “${q}”.`}
            </p>
            <ListaDaSecao secao={secao} resultados={resultados} orgao={orgao} />
            <Paginacao
              pagina={pagina}
              totalDePaginas={Math.max(1, Math.ceil(daSecao.total / POR_PAGINA))}
              caminho="/busca"
              parametros={{ q, secao }}
            />
          </section>
        </>
      ) : (
        <>
          <p role="status" className="text-lg text-tinta-suave">
            {totalGeral === 0
              ? `Nenhum resultado para “${q}”. Confira a grafia ou tente menos palavras.`
              : `${quantidade(totalGeral)} para “${q}”.`}
          </p>

          {paginas.length > 0 ? (
            <section aria-labelledby="titulo-paginas" className="mt-10">
              <h2 id="titulo-paginas" className={TITULO_DE_SECAO}>
                Páginas do portal
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {paginas.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="botao botao-secundario min-h-10 rounded-full py-2 text-sm">
                      {item.rotulo}
                      <Icone nome="seta-direita" className="size-4" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {SECOES_DA_BUSCA.map((nome) => {
            const resultado = resultados[nome];
            if (!resultado || resultado.total === 0) return null;
            return (
              <section key={nome} aria-labelledby={`titulo-${nome}`} className="mt-12">
                <h2 id={`titulo-${nome}`} className={TITULO_DE_SECAO}>
                  {TITULO_DA_SECAO_DA_BUSCA[nome]}{' '}
                  <span className="font-sans text-base font-normal tracking-normal text-tinta-fraca">({quantidade(resultado.total)})</span>
                </h2>
                <ListaDaSecao secao={nome} resultados={resultados} orgao={orgao} />
                {resultado.total > resultado.itens.length ? (
                  <p className="mt-4">
                    <Link href={enderecoDaBusca(q, nome)} className="link inline-flex items-center gap-1.5 font-semibold">
                      Ver os {resultado.total} resultados em {TITULO_DA_SECAO_DA_BUSCA[nome]}
                      <Icone nome="seta-direita" className="size-4" />
                    </Link>
                  </p>
                ) : null}
              </section>
            );
          })}
        </>
      )}
    </>
  );
}
