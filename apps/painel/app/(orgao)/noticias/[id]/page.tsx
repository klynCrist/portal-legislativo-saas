import { listarCategoriasDoPainel, obterNoticiaDoPainel, situacaoDaNoticia } from '@portal/db';
import { dataHoraNoFuso, fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';
import { CLASSE_LINK } from '@/components/ui';
import { dataHora, textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { excluirNoticiaDoPainel } from '../acoes';
import { FormularioNoticia } from '../FormularioNoticia';
import { EtiquetaDaSituacao } from '../SituacaoDaNoticia';

export const metadata: Metadata = { title: 'Editar notícia' };

interface PaginaProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EditarNoticia({ params, searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const { id } = await params;
  const [noticia, categorias, marca] = await Promise.all([
    obterNoticiaDoPainel(orgaoId, id),
    listarCategoriasDoPainel(orgaoId),
    obterMarcaDoOrgao(orgaoId),
  ]);
  if (!noticia) notFound();

  const fuso = fusoDaUf(marca?.uf ?? '');
  const situacao = situacaoDaNoticia(noticia);
  const noPortal = situacao === 'publicada' && marca ? enderecoNaVitrine(marca.slug, `/noticias/${noticia.slug}`) : null;

  return (
    <>
      <Link href="/noticias" className={`text-sm ${CLASSE_LINK}`}>
        ← Notícias
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">{noticia.titulo}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-gray-700">
        <EtiquetaDaSituacao situacao={situacao} />
        {situacao === 'agendada' && noticia.publicadaEm ? <span>Vai ao ar em {dataHora(noticia.publicadaEm, fuso)}.</span> : null}
        {noPortal ? (
          <a href={noPortal} className={CLASSE_LINK}>
            Ver no portal
          </a>
        ) : null}
      </p>

      <FormularioNoticia
        noticia={{
          id: noticia.id,
          titulo: noticia.titulo,
          slug: noticia.slug,
          resumo: noticia.resumo ?? '',
          conteudo: noticia.conteudo,
          autor: noticia.autor ?? '',
          categoriaId: noticia.categoriaId ?? '',
          status: noticia.status,
          publicadaEm: noticia.publicadaEm ? dataHoraNoFuso(noticia.publicadaEm, fuso) : '',
          imagemArquivoId: noticia.imagemArquivo?.id ?? '',
          imagemChave: noticia.imagemArquivo?.chave ?? '',
          imagemDescricao: noticia.imagemDescricao ?? '',
          creditoImagem: noticia.creditoImagem ?? '',
        }}
        categorias={categorias.map((c) => ({ id: c.id, nome: c.nome }))}
        mensagemInicial={textoDoParametro((await searchParams).criada) ? 'Notícia criada.' : undefined}
      />

      <section aria-labelledby="titulo-excluir" className="mt-8 rounded-md border border-gray-300 bg-white p-6">
        <h2 id="titulo-excluir" className="text-lg font-semibold">
          Excluir notícia
        </h2>
        <p className="mt-1 text-sm text-gray-700">
          Para tirar do portal sem apagar, mude a situação para Rascunho ou Arquivada.
        </p>
        <div className="mt-4">
          <ConfirmarExclusao
            acao={excluirNoticiaDoPainel}
            id={noticia.id}
            rotulo="Excluir esta notícia"
            pergunta="A notícia sai do portal na hora e deixa de aparecer no painel. O texto completo fica guardado no histórico. Confirma?"
          />
        </div>
      </section>
    </>
  );
}
