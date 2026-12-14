import { listarPaginasDoPainel, PAGINA_INICIAL, type PaginaNaLista } from '@portal/db';
import { fusoDaUf, Icone } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';
import { Aviso, CLASSE_LINK, CLASSE_LINK_BOTAO, Etiqueta } from '@/components/ui';
import { dataHora, textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao, podeEditarMenu, podeEditarPagina, podePublicarPagina } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { excluirPaginaDoPainel, tirarDoArDoPainel } from './acoes';
import { FormularioDoEndereco, FormularioNovaPagina } from './Formularios';

export const metadata: Metadata = { title: 'Páginas' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function SituacaoDaPagina({ pagina }: { pagina: PaginaNaLista }) {
  if (pagina.publicada) return <Etiqueta tom="verde">No ar</Etiqueta>;
  return pagina.versoes === 0 ? <Etiqueta tom="cinza">Nova, fora do ar</Etiqueta> : <Etiqueta tom="ambar">Fora do ar</Etiqueta>;
}

/** Publicação e rascunho em uma frase (a página própria nova ainda não tem publicação). */
function textoDaSituacao(pagina: PaginaNaLista, fuso: string): string {
  const partes: string[] = [];
  if (pagina.versoes > 0) partes.push(`Publicada pela última vez em ${dataHora(pagina.publicadaEm, fuso)}.`);
  if (pagina.rascunhoEm) {
    partes.push(`Rascunho salvo em ${dataHora(pagina.rascunhoEm, fuso)}${pagina.rascunhoPor ? ` por ${pagina.rascunhoPor}` : ''}, ainda não publicado.`);
  } else if (pagina.versoes === 0 && pagina.slug !== PAGINA_INICIAL) {
    partes.push('Ainda sem blocos: abra no construtor para montar.');
  }
  return partes.join(' ');
}

/** Ações de quem publica numa página própria: mudar o endereço, tirar do ar e excluir. */
function AcoesDeQuemPublica({ pagina, titulo }: { pagina: PaginaNaLista; titulo: string }) {
  return (
    <div className="mt-5 grid gap-4 border-t border-linha pt-4">
      <details>
        <summary className="w-fit cursor-pointer rounded text-sm font-semibold text-marca underline decoration-1 underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca">
          Mudar o endereço<span className="sr-only"> de “{titulo}”</span>
        </summary>
        <div className="mt-3">
          <FormularioDoEndereco pagina={{ id: pagina.id, slug: pagina.slug, titulo }} />
        </div>
      </details>
      <div className="flex flex-wrap items-start gap-3">
        {pagina.publicada ? (
          <ConfirmarExclusao
            acao={tirarDoArDoPainel}
            id={pagina.slug}
            rotulo={`Tirar “${titulo}” do ar`}
            pergunta="A página sai do portal na hora, e os links para ela passam a dar “página não encontrada”. Para ela voltar, publique de novo no construtor."
            confirmacao="Sim, tirar do ar"
          />
        ) : null}
        <ConfirmarExclusao
          acao={excluirPaginaDoPainel}
          id={pagina.slug}
          rotulo={`Excluir “${titulo}”`}
          pergunta={`${pagina.versoes > 0 ? 'A página e as versões publicadas saem' : 'A página sai'} do painel${pagina.publicada ? ' e do portal' : ''}. O conteúdo fica guardado no histórico. Confirma?`}
        />
      </div>
    </div>
  );
}

interface LinhaDaPaginaProps {
  pagina: PaginaNaLista;
  fuso: string;
  podePublicar: boolean;
  /** Endereço da vitrine do órgão, sem a barra do fim (nulo sem `URL_DA_VITRINE`). */
  enderecoDoPortal: string | null;
}

/** Uma página na lista: título, endereço, situação, construtor, portal e as ações de quem publica. */
function LinhaDaPagina({ pagina, fuso, podePublicar, enderecoDoPortal }: LinhaDaPaginaProps) {
  const inicial = pagina.slug === PAGINA_INICIAL;
  const titulo = inicial ? 'Página inicial' : pagina.titulo;
  const caminho = inicial ? '/' : `/${pagina.slug}`;
  const situacao = textoDaSituacao(pagina, fuso);
  return (
    <li className="cartao p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base leading-snug font-semibold break-words text-tinta">{titulo}</h3>
          <p className="mt-0.5 text-sm text-tinta-suave">
            Endereço no portal: <span className="font-mono break-all">{caminho}</span>
          </p>
        </div>
        <SituacaoDaPagina pagina={pagina} />
      </div>
      {situacao ? <p className="mt-2 text-sm text-tinta-suave">{situacao}</p> : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link href={inicial ? '/pagina-inicial' : `/paginas/${pagina.slug}`} className={CLASSE_LINK_BOTAO}>
          Abrir no construtor<span className="sr-only">: {titulo}</span>
        </Link>
        {pagina.publicada && enderecoDoPortal ? (
          <a href={`${enderecoDoPortal}${caminho}`} target="_blank" rel="noopener noreferrer" className={`${CLASSE_LINK} inline-flex items-center gap-1.5`}>
            Ver no portal<span className="sr-only">: {titulo} (abre em nova aba)</span>
            <Icone nome="externo" className="size-4" />
          </a>
        ) : null}
      </div>

      {!inicial && podePublicar ? <AcoesDeQuemPublica pagina={pagina} titulo={titulo} /> : null}
    </li>
  );
}

/**
 * Páginas do portal (Fase 8a): a inicial e as que o órgão cria (ex.: História da Câmara,
 * Carta de serviços), cada uma montada com blocos no construtor. A equipe cria e edita o
 * rascunho; responsável e administradores publicam, mudam o endereço, tiram do ar e excluem.
 */
export default async function Paginas({ searchParams }: PaginaProps) {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarPagina(papel)) notFound();
  const busca = await searchParams;

  const [paginas, marca] = await Promise.all([listarPaginasDoPainel(orgaoId), obterMarcaDoOrgao(orgaoId)]);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const podePublicar = podePublicarPagina(papel);
  const enderecoDoPortal = marca ? enderecoNaVitrine(marca.slug, '') : null;

  return (
    <>
      <h1 className="titulo-da-pagina">Páginas</h1>
      <p className="mt-2 max-w-3xl text-tinta-suave">
        A página inicial e as páginas que o órgão cria, como História da Câmara ou Carta de serviços. Cada uma é montada com blocos
        no construtor e só aparece no portal depois de publicada.
      </p>
      {podeEditarMenu(papel) ? (
        <p className="mt-2 max-w-3xl text-sm text-tinta-suave">
          Para a página aparecer no menu do cabeçalho do portal, inclua-a no{' '}
          <Link href="/menu" className={CLASSE_LINK}>
            Menu do portal
          </Link>
          .
        </p>
      ) : null}

      {textoDoParametro(busca.excluida) ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">Página excluída. O conteúdo dela ficou guardado no histórico.</Aviso>
        </div>
      ) : null}
      {podePublicar ? null : (
        <div className="mt-4">
          <Aviso tipo="info">
            Você cria páginas e monta o rascunho delas. Publicar, mudar o endereço, tirar do ar e excluir fica com o responsável e os
            administradores do órgão.
          </Aviso>
        </div>
      )}

      <section aria-labelledby="titulo-nova" className="mt-6 cartao p-5 sm:p-6">
        <h2 id="titulo-nova" className="text-lg font-semibold">
          Nova página
        </h2>
        <p className="mt-1 text-sm text-tinta-suave">Ela começa em branco e fora do ar: inclua os blocos no construtor e publique.</p>
        <div className="mt-4">
          <FormularioNovaPagina enderecoDoPortal={enderecoDoPortal} />
        </div>
      </section>

      <section aria-labelledby="titulo-lista" className="mt-8">
        <h2 id="titulo-lista" className="text-lg font-semibold">
          Páginas do portal
        </h2>
        <ul className="mt-4 space-y-4">
          {paginas.map((pagina) => (
            <LinhaDaPagina key={pagina.id} pagina={pagina} fuso={fuso} podePublicar={podePublicar} enderecoDoPortal={enderecoDoPortal} />
          ))}
        </ul>
      </section>
    </>
  );
}
