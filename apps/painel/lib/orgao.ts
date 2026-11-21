import 'server-only';
import { comOrgao, encontrarOrgaoIdPorHost, obterPrisma } from '@portal/db';
import { cache } from 'react';

/** O que o painel mostra do órgão no topo (white-label), mais o que as telas precisam. */
export interface MarcaDoOrgao {
  id: string;
  nomeOficial: string;
  brasaoUrl: string | null;
  /** Endereço padrão da vitrine ({slug}.<vitrines>). */
  slug: string;
  /** Define o fuso das datas (agendar publicação, histórico). */
  uf: string;
}

export const obterMarcaDoOrgao = cache(async (orgaoId: string): Promise<MarcaDoOrgao | null> => {
  const [config, organizacao] = await Promise.all([
    comOrgao(orgaoId, (tx) =>
      tx.orgaoConfig.findUnique({
        where: { orgaoId },
        select: { nomeOficial: true, brasaoUrl: true, uf: true },
      }),
    ),
    obterPrisma().organization.findUnique({ where: { id: orgaoId }, select: { slug: true } }),
  ]);
  return config && organizacao ? { id: orgaoId, ...config, slug: organizacao.slug } : null;
});

/** Órgão de onde o servidor veio (`/login?dominio=`), só se o domínio estiver cadastrado. */
export async function marcaDoDominio(dominio: string | undefined): Promise<MarcaDoOrgao | null> {
  if (!dominio || dominio.length > 253) return null;
  const orgaoId = await encontrarOrgaoIdPorHost(
    dominio.trim().toLowerCase(),
    process.env.DOMINIO_VITRINES,
  );
  return orgaoId ? obterMarcaDoOrgao(orgaoId) : null;
}

const PAPEIS: Record<string, string> = {
  owner: 'responsável',
  admin: 'administrador',
  member: 'membro',
};

export function rotuloDoPapel(papel: string): string {
  return PAPEIS[papel] ?? papel;
}

/** O histórico (auditoria) do órgão é para quem administra: responsável e administradores. */
export function podeVerHistorico(papel: string): boolean {
  return papel === 'owner' || papel === 'admin';
}
