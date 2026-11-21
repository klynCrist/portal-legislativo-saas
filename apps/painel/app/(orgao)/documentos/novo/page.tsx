import { listarTiposDeDocumento } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CLASSE_LINK } from '@/components/ui';
import { SITUACOES_COMUNS } from '@/lib/documentos';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { FormularioDocumento } from '../FormularioDocumento';

export const metadata: Metadata = { title: 'Novo documento' };

export default async function NovoDocumento() {
  const { orgaoId } = await exigirOrgaoAtivo();
  const tipos = await listarTiposDeDocumento(orgaoId);
  // Sem tipo, não há documento: a lista explica e leva para o cadastro dos tipos.
  if (tipos.length === 0) redirect('/documentos');

  return (
    <>
      <Link href="/documentos" className={`text-sm ${CLASSE_LINK}`}>
        ← Documentos
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">Novo documento</h1>
      <p className="mt-2 text-gray-700">O documento só aparece no portal quando estiver publicado.</p>
      <FormularioDocumento
        tipos={tipos.map((t) => ({ id: t.id, nome: t.nome }))}
        situacoes={SITUACOES_COMUNS}
        anoInicial={String(new Date().getUTCFullYear())}
      />
    </>
  );
}
