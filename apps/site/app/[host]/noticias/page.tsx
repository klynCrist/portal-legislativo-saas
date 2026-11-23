import { listarNoticiasPublicadas } from '@portal/db';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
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
      <CabecalhoDaPagina titulo="Notícias" />
      {resultado.itens.length === 0 ? (
        <p className="text-tinta-suave">Nenhuma notícia publicada ainda.</p>
      ) : (
        <ul className="-mt-7 divide-y divide-linha">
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
