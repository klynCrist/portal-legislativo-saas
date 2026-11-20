import { randomUUID } from 'node:crypto';
import type { PrismaClient, StatusContrato } from './generated/prisma/client';

export interface DadosDoOrgao {
  id?: string;
  nome: string;
  slug: string;
  cnpj: string;
  uf: string;
  municipio: string;
  /** Domínios próprios; o primeiro vira o canônico. */
  hosts?: string[];
  status?: StatusContrato;
}

/**
 * Implanta um órgão: organização, configuração, contrato e domínios, numa
 * transação. Exige o cliente do Super Admin (`obterPrismaPlataforma`), porque o
 * papel da aplicação não cria órgãos.
 */
export async function implantarOrgao(plataforma: PrismaClient, dados: DadosDoOrgao): Promise<string> {
  const id = dados.id ?? randomUUID();

  await plataforma.$transaction([
    plataforma.organization.create({
      data: { id, name: dados.nome, slug: dados.slug, createdAt: new Date() },
    }),
    plataforma.orgaoConfig.create({
      data: {
        orgaoId: id,
        nomeOficial: dados.nome,
        cnpj: dados.cnpj,
        uf: dados.uf,
        municipio: dados.municipio,
      },
    }),
    plataforma.contrato.create({
      data: { orgaoId: id, status: dados.status ?? 'IMPLANTACAO' },
    }),
    ...(dados.hosts ?? []).map((host, indice) =>
      plataforma.dominio.create({ data: { orgaoId: id, host, canonico: indice === 0 } }),
    ),
  ]);

  return id;
}
