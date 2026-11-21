import { listarNoticiasPublicadas } from '@portal/db';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CartaoNoticia } from '@/components/CartaoNoticia';
import { Paginacao } from '@/components/Paginacao';
import { exigirOrgao } from '@/lib/orgao';

export const metadata: Metadata = { title: 'Notícias' };

interface PaginaProps {
  params: Promise<{ host: string }>;
  searchParams: Promise<{ pagina?: string | string[] }>;
}

export default async function Noticias({ params, searchParams }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const { pagina } = await searchParams;
  const resultado = await listarNoticiasPublicadas(orgao.id, Number(typeof pagina === 'string' ? pagina : 1));
  if (resultado.total > 0 && resultado.pagina > resultado.totalDePaginas) notFound();

  return (
    <>
      <h1 className="text-3xl font-bold">Notícias</h1>
      {resultado.itens.length === 0 ? (
        <p className="mt-6 text-gray-800">Nenhuma notícia publicada ainda.</p>
      ) : (
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {resultado.itens.map((noticia) => (
            <li key={noticia.slug}>
              <CartaoNoticia noticia={noticia} uf={orgao.uf} />
            </li>
          ))}
        </ul>
      )}
      <Paginacao pagina={resultado.pagina} totalDePaginas={resultado.totalDePaginas} caminho="/noticias" />
    </>
  );
}
