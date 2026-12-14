import type { Metadata } from 'next';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { exigirOrgao } from '@/lib/orgao';
import { origemDoPainel } from '@/lib/roteamento';
import { PaginaDeBlocos } from '@/templates/camara/v1/blocos/PaginaDeBlocos';
import { PreviaNoPainel } from './PreviaNoPainel';

export const metadata: Metadata = { title: 'Pré-visualização', robots: { index: false, follow: false } };

/**
 * Os blocos chegam pela Server Action `desenharPrevia`, mas o navegador só recebe os
 * componentes 'use client' (mapa, vídeo, carrossel) que esta página importa. Esta
 * referência põe os de todos os blocos no manifesto da página; sem ela, a prévia quebra em
 * produção ("Could not find the module ... in the React Client Manifest"). No
 * desenvolvimento não aparece: lá tudo é compilado sob demanda.
 */
void PaginaDeBlocos;
// O cabeçalho da página própria (Fase 8a) também chega pela ação.
void CabecalhoDaPagina;

interface PaginaProps {
  params: Promise<{ host: string }>;
}

/**
 * Prévia do construtor (Fase 6b): a página inicial ou a página própria em edição, desenhada pela própria
 * vitrine. Só funciona dentro da moldura do painel (o proxy só deixa o painel emoldurar
 * esta página), que manda o rascunho por mensagem. Fica fora do menu, do mapa do site e
 * da busca.
 */
export default async function Previa({ params }: PaginaProps) {
  await exigirOrgao(params);
  return <PreviaNoPainel origemDoPainel={origemDoPainel(process.env.PAINEL_URL ?? 'http://localhost:3000')} />;
}
