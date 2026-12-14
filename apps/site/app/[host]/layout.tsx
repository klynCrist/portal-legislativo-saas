import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { PortalIndisponivel } from '@/components/PortalIndisponivel';
import { menuDaVitrine } from '@/lib/menu-do-portal';
import { resolverOrgao } from '@/lib/orgao';
import { cascaDoTemplate } from '@/templates';

interface LayoutProps {
  children: ReactNode;
  params: Promise<{ host: string }>;
}

export async function generateMetadata({ params }: Omit<LayoutProps, 'children'>): Promise<Metadata> {
  const orgao = await resolverOrgao((await params).host);
  if (!orgao) return {};
  if (orgao.bloqueado) {
    // Template sem %s: toda página do portal fica com este título, e nada entra na busca.
    const titulo = `Portal indisponível | ${orgao.nomeOficial}`;
    return { title: { default: titulo, template: titulo }, robots: { index: false, follow: false } };
  }
  return {
    title: { default: orgao.nomeOficial, template: `%s | ${orgao.nomeOficial}` },
    description: `Portal oficial da ${orgao.nomeOficial} (${orgao.municipio}/${orgao.uf}).`,
  };
}

/** Vitrine de um órgão: a casca vem do template e da versão cadastrados para ele. */
export default async function LayoutDoOrgao({ children, params }: LayoutProps) {
  const orgao = await resolverOrgao((await params).host);
  if (!orgao) notFound();
  if (orgao.bloqueado) return <PortalIndisponivel orgao={orgao} />;

  const Casca = cascaDoTemplate(orgao.template, orgao.templateVersao);
  return (
    <Casca orgao={orgao} menu={await menuDaVitrine(orgao)}>
      {children}
    </Casca>
  );
}
