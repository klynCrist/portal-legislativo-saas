import { listarTiposDeDocumento } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';

import { exigirOrgaoAtivo } from '@/lib/sessao';
import { excluirTipoDoPainel } from './acoes';
import { FormularioTipo } from './FormularioTipo';

export const metadata: Metadata = { title: 'Tipos de documento' };

export default async function TiposDeDocumento() {
  const { orgaoId } = await exigirOrgaoAtivo();
  const tipos = await listarTiposDeDocumento(orgaoId);

  return (
    <>
      <Link href="/documentos" className="voltar">
        Documentos
      </Link>
      <h1 className="titulo-da-pagina mt-3">Tipos de documento</h1>
      <p className="mt-2 text-tinta-suave">
        Os tipos que o regimento da Câmara usa (ex.: Lei Ordinária, Resolução, Requerimento). No portal, eles viram o
        filtro dos documentos e parte do endereço de cada um.
      </p>

      <section aria-labelledby="titulo-novo" className="mt-6 cartao p-5 sm:p-6">
        <h2 id="titulo-novo" className="text-lg font-semibold">
          Novo tipo
        </h2>
        <div className="mt-4">
          <FormularioTipo />
        </div>
      </section>

      <section aria-labelledby="titulo-existentes" className="mt-6">
        <h2 id="titulo-existentes" className="text-lg font-semibold">
          Tipos existentes
        </h2>
        {tipos.length === 0 ? (
          <p className="mt-2 text-tinta-suave">Nenhum tipo ainda.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {tipos.map((tipo) => (
              <li key={tipo.id} className="cartao p-4">
                <FormularioTipo tipo={{ id: tipo.id, nome: tipo.nome }} />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-tinta-suave">
                    {tipo._count.documentos} {tipo._count.documentos === 1 ? 'documento' : 'documentos'}. Endereço no portal:{' '}
                    <span className="font-mono">/documentos/{tipo.slug}/…</span> (não muda ao renomear).
                  </p>
                  {tipo._count.documentos === 0 ? (
                    <ConfirmarExclusao
                      acao={excluirTipoDoPainel}
                      id={tipo.id}
                      rotulo={`Excluir “${tipo.nome}”`}
                      pergunta="O tipo será excluído. Confirma?"
                    />
                  ) : (
                    <p className="text-sm text-tinta-suave">Para excluir, mude antes os documentos para outro tipo.</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
