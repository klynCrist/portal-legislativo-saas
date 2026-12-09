import { limparTextoRico } from '@portal/ui/texto-rico';
import type { Prisma, PrismaClient } from './generated/prisma/client';
import { comOrgao, type TransacaoDoOrgao } from './orgao';

/** Quem fez a alteração. O painel monta a partir da sessão e da requisição. */
export interface AutorDaAlteracao {
  usuarioId: string;
  nome: string;
  email: string;
  ip: string | null;
}

export interface RegistroDeAuditoria {
  /** Ex.: "noticia.publicada". */
  acao: string;
  entidade: string;
  entidadeId?: string | null;
  /** Frase para a tela de histórico. */
  resumo: string;
  antes?: Prisma.InputJsonValue;
  depois?: Prisma.InputJsonValue;
}

/**
 * Grava o registro. Use a transação da própria alteração (`comOrgao`): se uma
 * falhar, a outra também é desfeita, e nada muda no portal sem deixar rastro.
 * O Super Admin passa o cliente da plataforma.
 */
export async function registrarAuditoria(
  cliente: TransacaoDoOrgao | PrismaClient,
  orgaoId: string | null,
  autor: AutorDaAlteracao,
  registro: RegistroDeAuditoria,
): Promise<void> {
  await cliente.auditoria.create({
    data: {
      orgaoId,
      usuarioId: autor.usuarioId,
      usuarioNome: autor.nome,
      usuarioEmail: autor.email,
      ip: autor.ip,
      acao: registro.acao,
      entidade: registro.entidade,
      entidadeId: registro.entidadeId ?? null,
      resumo: registro.resumo,
      antes: registro.antes,
      depois: registro.depois,
    },
  });
}

/** Valor pronto para coluna JSON: datas viram texto ISO e `undefined` some. */
export function paraJson(valor: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(valor ?? null)) as Prisma.InputJsonValue;
}

/** Só os campos que mudaram, antes e depois; `null` se nada mudou. */
/**
 * Texto rico (notícia, "Sobre", biografia) como é gravado: o HTML limpo, só com o que a
 * vitrine desenha, venha de onde vier. O texto de antes do editor (parágrafos simples)
 * passa pela mesma limpeza na comparação: abrir e salvar sem mudar nada não vira
 * alteração no histórico. Vazio é nulo.
 */
export function textoRicoLimpo(valor: string | null): string | null {
  return valor === null ? null : limparTextoRico(valor) || null;
}

export function diferencas(
  antes: Record<string, unknown>,
  depois: Record<string, unknown>,
): { antes: Prisma.InputJsonObject; depois: Prisma.InputJsonObject } | null {
  const a = paraJson(antes) as Record<string, Prisma.InputJsonValue>;
  const d = paraJson(depois) as Record<string, Prisma.InputJsonValue>;
  const mudou = Object.keys(d).filter((campo) => JSON.stringify(a[campo] ?? null) !== JSON.stringify(d[campo] ?? null));
  if (mudou.length === 0) return null;
  return {
    antes: Object.fromEntries(mudou.map((campo) => [campo, a[campo] ?? null])),
    depois: Object.fromEntries(mudou.map((campo) => [campo, d[campo] ?? null])),
  };
}

export const HISTORICO_POR_PAGINA = 30;

/** Histórico do órgão, do mais recente para o mais antigo (o IP não sai daqui: só para perícia). */
export async function listarHistorico(orgaoId: string, pagina = 1, porPagina = HISTORICO_POR_PAGINA) {
  const paginaAtual = Math.max(1, Math.floor(pagina) || 1);
  return comOrgao(orgaoId, async (tx) => {
    const total = await tx.auditoria.count();
    const itens = await tx.auditoria.findMany({
      orderBy: { criadoEm: 'desc' },
      skip: (paginaAtual - 1) * porPagina,
      take: porPagina,
      select: { id: true, criadoEm: true, usuarioNome: true, usuarioEmail: true, acao: true, resumo: true },
    });
    return { itens, total, pagina: paginaAtual, totalDePaginas: Math.max(1, Math.ceil(total / porPagina)) };
  });
}
