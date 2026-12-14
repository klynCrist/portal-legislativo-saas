import { obterItemDeTransparenciaDoPainel, SECOES_DA_TRANSPARENCIA } from '@portal/db';
import { campoDaDataCivil } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';
import { CLASSE_LINK, EtiquetaDePublicacao } from '@/components/ui';
import { textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { CATEGORIAS } from '@/lib/transparencia';
import { excluirItemDoPainel } from '../acoes';
import { FormularioItem } from '../FormularioItem';

export const metadata: Metadata = { title: 'Editar item de transparência' };

interface PaginaProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EditarItem({ params, searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const { id } = await params;
  const [item, marca] = await Promise.all([obterItemDeTransparenciaDoPainel(orgaoId, id), obterMarcaDoOrgao(orgaoId)]);
  if (!item) notFound();

  // A página da seção do item na vitrine.
  const noPortal =
    item.publicado && marca ? enderecoNaVitrine(marca.slug, `/transparencia/${SECOES_DA_TRANSPARENCIA[item.categoria].slug}`) : null;

  return (
    <>
      <Link href="/transparencia" className="voltar">
        Transparência
      </Link>
      <h1 className="titulo-da-pagina mt-3">{item.titulo}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-tinta-suave">
        <EtiquetaDePublicacao publicado={item.publicado} />
        <span>{SECOES_DA_TRANSPARENCIA[item.categoria].titulo}</span>
        {noPortal ? (
          <a href={noPortal} className={CLASSE_LINK}>
            Ver no portal
          </a>
        ) : null}
      </p>

      <FormularioItem
        item={{
          id: item.id,
          categoria: item.categoria,
          titulo: item.titulo,
          descricao: item.descricao ?? '',
          url: item.url ?? '',
          arquivoId: item.arquivo?.id ?? '',
          arquivoChave: item.arquivo?.chave ?? '',
          arquivoNome: item.arquivo?.nome ?? '',
          referencia: item.referencia ?? '',
          data: item.data ? campoDaDataCivil(item.data) : '',
          ordem: item.ordem ? String(item.ordem) : '',
          publicado: item.publicado ? 'publicado' : 'rascunho',
        }}
        secoes={CATEGORIAS.map((c) => ({ valor: c, rotulo: SECOES_DA_TRANSPARENCIA[c].titulo }))}
        mensagemInicial={textoDoParametro((await searchParams).criado) ? 'Item criado.' : undefined}
      />

      <section aria-labelledby="titulo-excluir" className="mt-8 cartao p-5 sm:p-6">
        <h2 id="titulo-excluir" className="text-lg font-semibold">
          Excluir item
        </h2>
        <p className="mt-1 text-sm text-tinta-suave">Para tirar do portal sem apagar, mude a situação para Rascunho.</p>
        <div className="mt-4">
          <ConfirmarExclusao
            acao={excluirItemDoPainel}
            id={item.id}
            rotulo="Excluir este item"
            pergunta="O item sai da página de transparência na hora e deixa de aparecer no painel. Os dados ficam guardados no histórico. Confirma?"
          />
        </div>
      </section>
    </>
  );
}
