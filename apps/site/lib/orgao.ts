import { comOrgao, encontrarOrgaoIdPorHost } from '@portal/db';
import { cache } from 'react';

export interface OrgaoDaVitrine {
  id: string;
  nomeOficial: string;
}

/** Órgão dono do host, com o que a vitrine exibe. Memorizado por requisição. */
export const resolverOrgao = cache(async (host: string): Promise<OrgaoDaVitrine | null> => {
  const orgaoId = await encontrarOrgaoIdPorHost(host, process.env.DOMINIO_VITRINES);
  if (!orgaoId) return null;

  const config = await comOrgao(orgaoId, (tx) =>
    tx.orgaoConfig.findUnique({ where: { orgaoId }, select: { nomeOficial: true } }),
  );
  return config ? { id: orgaoId, nomeOficial: config.nomeOficial } : null;
});
