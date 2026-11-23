import type { Metadata } from 'next';
import Link from 'next/link';

import { exigirOrgaoAtivo } from '@/lib/sessao';
import { FormularioVereador } from '../FormularioVereador';

export const metadata: Metadata = { title: 'Novo vereador' };

export default async function NovoVereador() {
  await exigirOrgaoAtivo();

  return (
    <>
      <Link href="/vereadores" className="voltar">
        Vereadores
      </Link>
      <h1 className="titulo-da-pagina mt-3">Novo vereador</h1>
      <p className="mt-2 text-tinta-suave">
        Em exercício, o vereador aparece no portal assim que salvar. O cargo na Mesa Diretora e as comissões são cadastrados
        nas páginas de cada uma.
      </p>
      <FormularioVereador />
    </>
  );
}
