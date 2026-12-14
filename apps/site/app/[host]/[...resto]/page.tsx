import { blocosDaPaginaPropria } from '@portal/blocos';
import { paginaPublicada, problemaDoEnderecoDaPagina } from '@portal/db';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { exigirOrgao } from '@/lib/orgao';
import { PaginaDeBlocos } from '@/templates/camara/v1/blocos/PaginaDeBlocos';

interface PaginaProps {
  params: Promise<{ host: string; resto: string[] }>;
}

/** Uma consulta por requisição, para os metadados e a página. */
const paginaDoOrgao = cache((orgaoId: string, endereco: string) => paginaPublicada(orgaoId, endereco));

/**
 * A página própria publicada neste endereço (Fase 8a), ou nula: endereço com mais de um
 * trecho, fora do formato, de página pronta ou sem página no ar. As páginas prontas têm
 * pasta própria e chegam antes deste caminho; os nomes delas são reservados.
 */
async function carregar(params: PaginaProps['params']) {
  const orgao = await exigirOrgao(params);
  const { resto } = await params;
  const endereco = resto.length === 1 ? resto[0] : undefined;
  if (!endereco || problemaDoEnderecoDaPagina(endereco)) return null;
  const pagina = await paginaDoOrgao(orgao.id, endereco);
  return pagina ? { orgao, pagina } : null;
}

export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const carregada = await carregar(params);
  return carregada ? { title: carregada.pagina.titulo } : {};
}

/**
 * Página que o órgão criou no painel (ex.: /historia-da-camara), montada com os blocos do
 * template e o título no cabeçalho. Qualquer outro caminho: 404 com a casca do órgão.
 */
export default async function PaginaDoOrgao({ params }: PaginaProps) {
  const carregada = await carregar(params);
  if (!carregada) notFound();
  const { orgao, pagina } = carregada;
  return (
    <PaginaDeBlocos
      blocos={blocosDaPaginaPropria(pagina.publicado)}
      orgao={orgao}
      cabecalho={<CabecalhoDaPagina titulo={pagina.titulo} />}
    />
  );
}
