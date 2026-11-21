import { listarTiposDeEvento, obterEventoDoPainel } from '@portal/db';
import { dataHoraNoFuso, fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao';
import { CLASSE_LINK, EtiquetaDePublicacao } from '@/components/ui';
import { TIPOS_DE_EVENTO_COMUNS } from '@/lib/agenda';
import { textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { excluirEventoDoPainel } from '../acoes';
import { FormularioEvento } from '../FormularioEvento';

export const metadata: Metadata = { title: 'Editar evento' };

interface PaginaProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EditarEvento({ params, searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const { id } = await params;
  const [evento, usados, marca] = await Promise.all([
    obterEventoDoPainel(orgaoId, id),
    listarTiposDeEvento(orgaoId),
    obterMarcaDoOrgao(orgaoId),
  ]);
  if (!evento) notFound();

  const fuso = fusoDaUf(marca?.uf ?? '');
  const dia = dataHoraNoFuso(evento.inicio, fuso).slice(0, 10);
  // O dia do evento no calendário da vitrine (mesmo endereço que a agenda pública usa).
  const noPortal = evento.publicado && marca ? enderecoNaVitrine(marca.slug, `/agenda?mes=${dia.slice(0, 7)}&dia=${dia}`) : null;

  return (
    <>
      <Link href="/agenda" className={`text-sm ${CLASSE_LINK}`}>
        ← Agenda
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">{evento.titulo}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-gray-700">
        <EtiquetaDePublicacao publicado={evento.publicado} />
        {noPortal ? (
          <a href={noPortal} className={CLASSE_LINK}>
            Ver no portal
          </a>
        ) : null}
      </p>

      <FormularioEvento
        evento={{
          id: evento.id,
          titulo: evento.titulo,
          tipo: evento.tipo ?? '',
          descricao: evento.descricao ?? '',
          inicio: dataHoraNoFuso(evento.inicio, fuso),
          fim: evento.fim ? dataHoraNoFuso(evento.fim, fuso) : '',
          local: evento.local ?? '',
          linkTransmissao: evento.linkTransmissao ?? '',
          publicado: evento.publicado ? 'publicado' : 'rascunho',
        }}
        tiposSugeridos={[...new Set([...usados, ...TIPOS_DE_EVENTO_COMUNS])]}
        mensagemInicial={textoDoParametro((await searchParams).criado) ? 'Evento criado.' : undefined}
      />

      <section aria-labelledby="titulo-excluir" className="mt-8 rounded-md border border-gray-300 bg-white p-6">
        <h2 id="titulo-excluir" className="text-lg font-semibold">
          Excluir evento
        </h2>
        <p className="mt-1 text-sm text-gray-700">Para tirar do portal sem apagar, mude a situação para Rascunho.</p>
        <div className="mt-4">
          <ConfirmarExclusao
            acao={excluirEventoDoPainel}
            id={evento.id}
            rotulo="Excluir este evento"
            pergunta="O evento sai da agenda do portal na hora e deixa de aparecer no painel. Os dados ficam guardados no histórico. Confirma?"
          />
        </div>
      </section>
    </>
  );
}
