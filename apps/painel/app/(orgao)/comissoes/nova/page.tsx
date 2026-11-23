import type { Metadata } from 'next';
import Link from 'next/link';

import { exigirOrgaoAtivo } from '@/lib/sessao';
import { FormularioComissao } from '../FormularioComissao';

export const metadata: Metadata = { title: 'Nova comissão' };

export default async function NovaComissao() {
  await exigirOrgaoAtivo();

  return (
    <>
      <Link href="/comissoes" className="voltar">
        Comissões
      </Link>
      <h1 className="titulo-da-pagina mt-3">Nova comissão</h1>
      <p className="mt-2 text-tinta-suave">Depois de criar, inclua os membros na página da comissão.</p>
      <FormularioComissao />
    </>
  );
}
