import { listarTiposDeDocumento } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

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
      <Link href="/documentos" className="voltar">
        Documentos
      </Link>
      <h1 className="titulo-da-pagina mt-3">Novo documento</h1>
      <p className="mt-2 text-tinta-suave">O documento só aparece no portal quando estiver publicado.</p>
      <FormularioDocumento
        tipos={tipos.map((t) => ({ id: t.id, nome: t.nome }))}
        situacoes={SITUACOES_COMUNS}
        anoInicial={String(new Date().getUTCFullYear())}
      />
    </>
  );
}
