import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { resolverOrgao } from '@/lib/orgao';
import { cascaDoTemplate } from '@/templates';

interface LayoutProps {
  children: ReactNode;
  params: Promise<{ host: string }>;
}

export async function generateMetadata({ params }: Omit<LayoutProps, 'children'>): Promise<Metadata> {
  const orgao = await resolverOrgao((await params).host);
  if (!orgao) return {};
  return {
    title: { default: orgao.nomeOficial, template: `%s | ${orgao.nomeOficial}` },
    description: `Portal oficial da ${orgao.nomeOficial} (${orgao.municipio}/${orgao.uf}).`,
  };
}

/** Vitrine de um órgão: a casca vem do template e da versão cadastrados para ele. */
export default async function LayoutDoOrgao({ children, params }: LayoutProps) {
  const orgao = await resolverOrgao((await params).host);
  if (!orgao) notFound();

  const Casca = cascaDoTemplate(orgao.template, orgao.templateVersao);
  return <Casca orgao={orgao}>{children}</Casca>;
}
