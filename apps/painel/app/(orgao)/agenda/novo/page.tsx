import { listarTiposDeEvento } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CLASSE_LINK } from '@/components/ui';
import { TIPOS_DE_EVENTO_COMUNS } from '@/lib/agenda';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { FormularioEvento } from '../FormularioEvento';

export const metadata: Metadata = { title: 'Novo evento' };

export default async function NovoEvento() {
  const { orgaoId } = await exigirOrgaoAtivo();
  const usados = await listarTiposDeEvento(orgaoId);

  return (
    <>
      <Link href="/agenda" className={`text-sm ${CLASSE_LINK}`}>
        ← Agenda
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">Novo evento</h1>
      <p className="mt-2 text-gray-700">O evento só aparece na agenda do portal quando estiver publicado.</p>
      <FormularioEvento tiposSugeridos={[...new Set([...usados, ...TIPOS_DE_EVENTO_COMUNS])]} />
    </>
  );
}
