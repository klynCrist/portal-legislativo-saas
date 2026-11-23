import { obterNoticiaPublicada } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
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
    <article>
      <CabecalhoDaPagina
        titulo={noticia.titulo}
        trilha={[{ href: '/noticias', rotulo: 'Notícias' }]}
        sobretitulo={noticia.categoria?.nome}
        descricao={noticia.resumo ? <p>{noticia.resumo}</p> : undefined}
      >
        {noticia.publicadaEm || noticia.autor ? (
          <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-tinta-fraca">
            {noticia.publicadaEm ? (
              <span className="inline-flex items-center gap-1.5">
                <Icone nome="calendario" className="size-4" />
                <span>
                  Publicada em <time dateTime={noticia.publicadaEm.toISOString()}>{dataPorExtenso(noticia.publicadaEm, orgao.uf)}</time>
                </span>
              </span>
            ) : null}
            {noticia.autor ? <span>{noticia.autor}</span> : null}
          </p>
        ) : null}
      </CabecalhoDaPagina>

      <div className="max-w-3xl">
        {noticia.imagemArquivo || noticia.imagemUrl ? (
          <figure className="mb-10">
            {/* Com a descrição visível na legenda, o alt fica vazio para o leitor de tela não repetir. */}
            {noticia.imagemArquivo ? (
              <ImagemDoArquivo
                imagem={noticia.imagemArquivo}
                alt={noticia.imagemDescricao ? '' : noticia.titulo}
                sizes="(min-width: 48rem) 48rem, 100vw"
                className="h-auto w-full rounded-2xl bg-papel object-cover"
                prioridade
              />
            ) : (
              // biome-ignore lint/performance/noImgElement: endereço externo, do conteúdo migrado de portais antigos.
              <img
                src={noticia.imagemUrl ?? ''}
                alt={noticia.imagemDescricao ? '' : noticia.titulo}
                className="w-full rounded-2xl bg-papel object-cover"
              />
            )}
            {noticia.imagemDescricao || noticia.creditoImagem ? (
              <figcaption className="mt-3 text-sm text-tinta-fraca">
                {noticia.imagemDescricao}
                {noticia.creditoImagem ? ` (${noticia.creditoImagem})` : null}
              </figcaption>
            ) : null}
          </figure>
        ) : null}

        {/* Texto de leitura: corpo maior, entrelinha folgada e linhas de até ~70 caracteres. */}
        <div className="space-y-5 text-lg leading-[1.75] text-tinta">
          {paragrafos(noticia.conteudo).map((paragrafo) => (
            <p key={paragrafo}>{paragrafo}</p>
          ))}
        </div>

        <p className="nao-imprimir mt-12 border-t border-linha pt-6">
          <Link href="/noticias" className="link inline-flex items-center gap-1.5 font-semibold">
            <Icone nome="seta-esquerda" className="size-4" />
            Todas as notícias
          </Link>
        </p>
      </div>
    </article>
  );
}
