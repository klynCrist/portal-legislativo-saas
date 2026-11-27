/**
 * Módulos por contrato (Fase 5c): Ouvidoria e e-SIC no próprio portal (nativo) ou
 * num sistema que a Câmara já usa, como o Fala.BR (externo, com o link). Quem grava é
 * o Super Admin; painel e vitrine só leem o contrato do órgão.
 */
import type { ModoDoModulo } from './generated/prisma/client';
import { comOrgao } from './orgao';

export type NomeDoModulo = 'ouvidoria' | 'esic';

export interface ModuloDoOrgao {
  modo: ModoDoModulo;
  /** Endereço do outro sistema (https), só no modo externo. */
  link: string | null;
}

export type ModulosDoOrgao = Record<NomeDoModulo, ModuloDoOrgao>;

/** Sem contrato (ou antes de alguém mudar), os dois módulos são do portal. */
export const MODULOS_NATIVOS: ModulosDoOrgao = {
  ouvidoria: { modo: 'NATIVO', link: null },
  esic: { modo: 'NATIVO', link: null },
};

/** Módulos do contrato mais recente do órgão. */
export async function modulosDoOrgao(orgaoId: string): Promise<ModulosDoOrgao> {
  const contrato = await comOrgao(orgaoId, (tx) =>
    tx.contrato.findFirst({
      orderBy: { criadoEm: 'desc' },
      select: { ouvidoria: true, ouvidoriaLink: true, esic: true, esicLink: true },
    }),
  );
  return contrato ? modulosDoContrato(contrato) : MODULOS_NATIVOS;
}

/** Os módulos a partir das colunas do contrato; o link só vale no modo externo. */
export function modulosDoContrato(contrato: {
  ouvidoria: ModoDoModulo;
  ouvidoriaLink: string | null;
  esic: ModoDoModulo;
  esicLink: string | null;
}): ModulosDoOrgao {
  return {
    ouvidoria: { modo: contrato.ouvidoria, link: contrato.ouvidoria === 'EXTERNO' ? contrato.ouvidoriaLink : null },
    esic: { modo: contrato.esic, link: contrato.esic === 'EXTERNO' ? contrato.esicLink : null },
  };
}

/**
 * Se o órgão tem registros do módulo no portal. Com o módulo externo, o painel continua
 * mostrando a caixa enquanto houver o que foi recebido antes da mudança.
 */
export async function temRegistrosNoPortal(orgaoId: string, modulo: NomeDoModulo): Promise<boolean> {
  const registro = await comOrgao(orgaoId, (tx) =>
    modulo === 'ouvidoria'
      ? tx.manifestacao.findFirst({ select: { id: true } })
      : tx.pedidoDeInformacao.findFirst({ select: { id: true } }),
  );
  return registro !== null;
}
