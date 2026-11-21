import { obterNoticiaPublicada } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ImagemDoArquivo } from '@/components/ImagemDoArquivo';
import { dataPorExtenso } from '@/lib/datas';
import { exigirOrgao, resolverOrgao } from '@/lib/orgao';
import { paragrafos } from '@/lib/texto';

interface PaginaProps {
  params: Promise<{ host: string; slug: string }>;
}

export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const { host, slug } = await params;
  const orgao = await resolverOrgao(host);
  const noticia = orgao ? await obterNoticiaPublicada(orgao.id, slug) : null;
  return noticia ? { title: noticia.titulo, description: noticia.resumo ?? undefined } : {};
}

export default async function PaginaDaNoticia({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const noticia = await obterNoticiaPublicada(orgao.id, (await params).slug);
  if (!noticia) notFound();

  return (
    <article className="max-w-3xl">
      <Link href="/noticias" className="text-sm text-primaria-forte underline">
        ← Notícias
      </Link>
      {noticia.categoria ? <p className="mt-4 text-sm font-medium text-primaria-forte">{noticia.categoria.nome}</p> : null}
      <h1 className="mt-1 text-3xl font-bold">{noticia.titulo}</h1>
      <p className="mt-2 text-sm text-gray-700">
        {noticia.publicadaEm ? (
          <>
            Publicada em{' '}
            <time dateTime={noticia.publicadaEm.toISOString()}>{dataPorExtenso(noticia.publicadaEm, orgao.uf)}</time>
          </>
        ) : null}
        {noticia.autor ? ` · ${noticia.autor}` : null}
      </p>
      {noticia.resumo ? <p className="mt-4 text-lg text-gray-800">{noticia.resumo}</p> : null}

      {noticia.imagemArquivo || noticia.imagemUrl ? (
        <figure className="mt-6">
          {/* Com a descrição visível na legenda, o alt fica vazio para o leitor de tela não repetir. */}
          {noticia.imagemArquivo ? (
            <ImagemDoArquivo
              imagem={noticia.imagemArquivo}
              alt={noticia.imagemDescricao ? '' : noticia.titulo}
              sizes="(min-width: 48rem) 48rem, 100vw"
              className="h-auto w-full rounded-lg object-cover"
              prioridade
            />
          ) : (
            // biome-ignore lint/performance/noImgElement: endereço externo, do conteúdo migrado de portais antigos.
            <img
              src={noticia.imagemUrl ?? ''}
              alt={noticia.imagemDescricao ? '' : noticia.titulo}
              className="w-full rounded-lg object-cover"
            />
          )}
          {noticia.imagemDescricao || noticia.creditoImagem ? (
            <figcaption className="mt-2 text-sm text-gray-700">
              {noticia.imagemDescricao}
              {noticia.creditoImagem ? ` (${noticia.creditoImagem})` : null}
            </figcaption>
          ) : null}
        </figure>
      ) : null}

      <div className="mt-6 space-y-4 text-gray-800">
        {paragrafos(noticia.conteudo).map((paragrafo) => (
          <p key={paragrafo}>{paragrafo}</p>
        ))}
      </div>
    </article>
  );
}
