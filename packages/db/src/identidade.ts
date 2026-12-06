/**
 * Identidade e tema do órgão (Fase 6d): brasão enviado e cores primária e de destaque.
 * Só o Super Admin altera (o papel do painel não tem UPDATE nessas colunas); a vitrine
 * garante o contraste a partir das cores (`temaAcessivel`, de @portal/ui).
 */
import { type AutorDaAlteracao, diferencas, registrarAuditoria } from './auditoria';
import type { PrismaClient } from './generated/prisma/client';

export interface IdentidadeDoOrgao {
  /** Hex "#rrggbb", em minúsculas. */
  corPrimaria: string;
  corDestaque: string;
  /** Arquivo de imagem do próprio órgão, ou `null` para tirar o brasão enviado. */
  brasaoArquivoId: string | null;
}

export type ResultadoDaIdentidade = 'alterada' | 'sem-alteracao' | 'nao-encontrado' | 'brasao-invalido';

const NOMES: Record<keyof IdentidadeDoOrgao, string> = {
  corPrimaria: 'a cor primária',
  corDestaque: 'a cor de destaque',
  brasaoArquivoId: 'o brasão',
};

function emFrase(partes: string[]): string {
  return partes.length <= 1 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}`;
}

/**
 * Grava a identidade com o cliente da plataforma (Super Admin) e registra no histórico do
 * órgão, numa transação. O brasão precisa ser imagem do próprio órgão (o cliente da
 * plataforma passa por cima do RLS, então a conferência é explícita).
 */
export async function atualizarIdentidadeDoOrgao(
  plataforma: PrismaClient,
  orgaoId: string,
  autor: AutorDaAlteracao,
  dados: IdentidadeDoOrgao,
): Promise<ResultadoDaIdentidade> {
  return plataforma.$transaction(async (tx): Promise<ResultadoDaIdentidade> => {
    const atual = await tx.orgaoConfig.findUnique({
      where: { orgaoId },
      select: { corPrimaria: true, corDestaque: true, brasaoArquivoId: true },
    });
    if (!atual) return 'nao-encontrado';

    if (dados.brasaoArquivoId && dados.brasaoArquivoId !== atual.brasaoArquivoId) {
      const imagem = await tx.arquivo.findFirst({
        where: { id: dados.brasaoArquivoId, orgaoId, tipo: { startsWith: 'image/' } },
        select: { id: true },
      });
      if (!imagem) return 'brasao-invalido';
    }

    const mudancas = diferencas(atual, { ...dados });
    if (!mudancas) return 'sem-alteracao';

    await tx.orgaoConfig.update({ where: { orgaoId }, data: dados });
    const campos = Object.keys(mudancas.depois) as (keyof IdentidadeDoOrgao)[];
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'orgao.identidade_alterada',
      entidade: 'orgao',
      entidadeId: orgaoId,
      resumo: `Equipe WWS alterou ${emFrase(campos.map((campo) => NOMES[campo]))}`,
      antes: mudancas.antes,
      depois: mudancas.depois,
    });
    return 'alterada';
  });
}
