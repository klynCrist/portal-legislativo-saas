import { listarTiposDeDocumento, obterDocumentoDoPainel, tituloDoDocumento } from '@portal/db';
import { campoDaDataCivil } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';
import { CLASSE_LINK, EtiquetaDePublicacao } from '@/components/ui';
import { SITUACOES_COMUNS } from '@/lib/documentos';
import { textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { excluirDocumentoDoPainel } from '../acoes';
import { FormularioDocumento } from '../FormularioDocumento';

export const metadata: Metadata = { title: 'Editar documento' };

interface PaginaProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EditarDocumento({ params, searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const { id } = await params;
  const [documento, tipos, marca] = await Promise.all([
    obterDocumentoDoPainel(orgaoId, id),
    listarTiposDeDocumento(orgaoId),
    obterMarcaDoOrgao(orgaoId),
  ]);
  if (!documento) notFound();

  const titulo = tituloDoDocumento({ tipo: documento.tipo.nome, numero: documento.numero, ano: documento.ano });
  const noPortal =
    documento.publicado && marca
      ? enderecoNaVitrine(marca.slug, `/documentos/${documento.tipo.slug}/${documento.ano}/${documento.numero}`)
      : null;

  return (
    <>
      <Link href="/documentos" className={`text-sm ${CLASSE_LINK}`}>
        ← Documentos
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">{titulo}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-gray-700">
        <EtiquetaDePublicacao publicado={documento.publicado} />
        {noPortal ? (
          <a href={noPortal} className={CLASSE_LINK}>
            Ver no portal
          </a>
        ) : null}
      </p>

      <FormularioDocumento
        documento={{
          id: documento.id,
          tipoId: documento.tipoId,
          numero: String(documento.numero),
          ano: String(documento.ano),
          ementa: documento.ementa,
          data: campoDaDataCivil(documento.data),
          autoria: documento.autoria ?? '',
          situacao: documento.situacao ?? '',
          arquivoId: documento.arquivo?.id ?? '',
          arquivoChave: documento.arquivo?.chave ?? '',
          arquivoNome: documento.arquivo?.nome ?? '',
          arquivoUrl: documento.arquivoUrl ?? '',
          publicado: documento.publicado ? 'publicado' : 'rascunho',
        }}
        tipos={tipos.map((t) => ({ id: t.id, nome: t.nome }))}
        situacoes={SITUACOES_COMUNS}
        mensagemInicial={textoDoParametro((await searchParams).criado) ? 'Documento criado.' : undefined}
      />

      <section aria-labelledby="titulo-excluir" className="mt-8 rounded-md border border-gray-300 bg-white p-6">
        <h2 id="titulo-excluir" className="text-lg font-semibold">
          Excluir documento
        </h2>
        <p className="mt-1 text-sm text-gray-700">
          Para tirar do portal sem apagar, mude para Rascunho. Documento publicado tem endereço permanente: prefira corrigir a excluir.
        </p>
        <div className="mt-4">
          <ConfirmarExclusao
            acao={excluirDocumentoDoPainel}
            id={documento.id}
            rotulo="Excluir este documento"
            pergunta="O documento sai do portal na hora e deixa de aparecer no painel. Os dados ficam guardados no histórico. Confirma?"
          />
        </div>
      </section>
    </>
  );
}
