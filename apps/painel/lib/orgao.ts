import 'server-only';
import { comOrgao, encontrarOrgaoIdPorHost } from '@portal/db';
import { cache } from 'react';

/** O que o painel mostra do órgão no topo (white-label). */
export interface MarcaDoOrgao {
  id: string;
  nomeOficial: string;
  brasaoUrl: string | null;
}

export const obterMarcaDoOrgao = cache(async (orgaoId: string): Promise<MarcaDoOrgao | null> => {
  const config = await comOrgao(orgaoId, (tx) =>
    tx.orgaoConfig.findUnique({
      where: { orgaoId },
      select: { nomeOficial: true, brasaoUrl: true },
    }),
  );
  return config ? { id: orgaoId, ...config } : null;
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
