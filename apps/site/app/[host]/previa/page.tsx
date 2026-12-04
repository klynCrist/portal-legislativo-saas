import type { Metadata } from 'next';
import { exigirOrgao } from '@/lib/orgao';
import { origemDoPainel } from '@/lib/roteamento';
import { PreviaNoPainel } from './PreviaNoPainel';

export const metadata: Metadata = { title: 'Pré-visualização', robots: { index: false, follow: false } };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

/**
 * Prévia do construtor (Fase 6b): a página inicial em edição, desenhada pela própria
 * vitrine. Só funciona dentro da moldura do painel (o proxy só deixa o painel emoldurar
 * esta página), que manda o rascunho por mensagem. Fica fora do menu, do mapa do site e
 * da busca.
 */
export default async function Previa({ params }: PaginaProps) {
  await exigirOrgao(params);
  return <PreviaNoPainel origemDoPainel={origemDoPainel(process.env.PAINEL_URL ?? 'http://localhost:3000')} />;
}
