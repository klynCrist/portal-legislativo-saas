import { SECOES_DA_TRANSPARENCIA } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CLASSE_LINK } from '@/components/ui';
import { textoDoParametro } from '@/lib/formatos';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { CATEGORIAS, categoriaDoParametro } from '@/lib/transparencia';
import { FormularioItem } from '../FormularioItem';

export const metadata: Metadata = { title: 'Novo item de transparência' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function NovoItem({ searchParams }: PaginaProps) {
  await exigirOrgaoAtivo();
  const secao = categoriaDoParametro(textoDoParametro((await searchParams).secao));

  return (
    <>
      <Link href="/transparencia" className={`text-sm ${CLASSE_LINK}`}>
        ← Transparência
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">Novo item de transparência</h1>
      <p className="mt-2 text-gray-700">O item só aparece no portal quando estiver publicado.</p>
      <FormularioItem
        secoes={CATEGORIAS.map((c) => ({ valor: c, rotulo: SECOES_DA_TRANSPARENCIA[c].titulo }))}
        secaoInicial={secao ?? undefined}
      />
    </>
  );
}
