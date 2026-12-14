import { listarCategoriasDoPainel } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';

import { exigirOrgaoAtivo } from '@/lib/sessao';
import { excluirCategoriaDoPainel } from './acoes';
import { FormularioCategoria } from './FormularioCategoria';

export const metadata: Metadata = { title: 'Categorias de notícias' };

export default async function Categorias() {
  const { orgaoId } = await exigirOrgaoAtivo();
  const categorias = await listarCategoriasDoPainel(orgaoId);

  return (
    <>
      <Link href="/noticias" className="voltar">
        Notícias
      </Link>
      <h1 className="titulo-da-pagina mt-3">Categorias de notícias</h1>
      <p className="mt-2 text-tinta-suave">A categoria aparece acima do título da notícia no portal.</p>

      <section aria-labelledby="titulo-nova" className="mt-6 cartao p-5 sm:p-6">
        <h2 id="titulo-nova" className="text-lg font-semibold">
          Nova categoria
        </h2>
        <div className="mt-4">
          <FormularioCategoria />
        </div>
      </section>

      <section aria-labelledby="titulo-existentes" className="mt-6">
        <h2 id="titulo-existentes" className="text-lg font-semibold">
          Categorias existentes
        </h2>
        {categorias.length === 0 ? (
          <p className="mt-2 text-tinta-suave">Nenhuma categoria ainda.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {categorias.map((categoria) => (
              <li key={categoria.id} className="cartao p-4">
                <FormularioCategoria categoria={{ id: categoria.id, nome: categoria.nome }} />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-tinta-suave">
                    {categoria._count.noticias} {categoria._count.noticias === 1 ? 'notícia' : 'notícias'}
                  </p>
                  <ConfirmarExclusao
                    acao={excluirCategoriaDoPainel}
                    id={categoria.id}
                    rotulo={`Excluir “${categoria.nome}”`}
                    pergunta={
                      categoria._count.noticias > 0
                        ? `As ${categoria._count.noticias} notícias desta categoria continuam no ar, só que sem categoria. Confirma?`
                        : 'A categoria será excluída. Confirma?'
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
