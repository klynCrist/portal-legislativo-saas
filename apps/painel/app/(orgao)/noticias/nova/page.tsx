import { listarCategoriasDoPainel } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';

import { exigirOrgaoAtivo } from '@/lib/sessao';
import { FormularioNoticia } from '../FormularioNoticia';

export const metadata: Metadata = { title: 'Nova notícia' };

export default async function NovaNoticia() {
  const { orgaoId } = await exigirOrgaoAtivo();
  const categorias = await listarCategoriasDoPainel(orgaoId);

  return (
    <>
      <Link href="/noticias" className="voltar">
        Notícias
      </Link>
      <h1 className="titulo-da-pagina mt-3">Nova notícia</h1>
      <p className="mt-2 text-tinta-suave">Comece em rascunho, se preferir: a notícia só aparece no portal quando for publicada.</p>
      <FormularioNoticia categorias={categorias.map((c) => ({ id: c.id, nome: c.nome }))} />
    </>
  );
}
