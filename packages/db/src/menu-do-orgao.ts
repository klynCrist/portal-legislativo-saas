/**
 * Gravação do menu do portal pelo painel (Fase 8b): responsável e administradores montam o
 * menu do cabeçalho, e o histórico guarda o menu de antes e o de depois. As regras do menu
 * (o que entra, limites, menu padrão) ficam em `menu.ts`, sem o cliente do banco.
 */
import { type AutorDaAlteracao, registrarAuditoria } from './auditoria';
import { Prisma } from './generated/prisma/client';
import { lerMenu, type MenuDoPortal, paginasProntas, problemasDoMenu } from './menu';
import { comOrgao } from './orgao';
import { PAGINA_INICIAL } from './paginas';

export interface MenuNoPainel {
  /** O menu que o órgão montou; `null` quando vale o padrão do template. */
  menu: MenuDoPortal | null;
  template: string;
  templateVersao: number;
}

export async function menuNoPainel(orgaoId: string): Promise<MenuNoPainel | null> {
  return comOrgao(orgaoId, async (tx) => {
    const config = await tx.orgaoConfig.findUnique({ where: { orgaoId }, select: { menu: true, template: true, templateVersao: true } });
    return config ? { menu: lerMenu(config.menu), template: config.template, templateVersao: config.templateVersao } : null;
  });
}

/** O menu como JSON do Prisma (os tipos do menu não têm a assinatura de índice que ele pede). */
function comoJson(valor: MenuDoPortal | null): Prisma.InputJsonValue {
  return valor as unknown as Prisma.InputJsonValue;
}

/** "7 itens no topo, 2 grupos" — para a frase do histórico. */
function resumoDoMenu(menu: MenuDoPortal): string {
  const grupos = menu.itens.filter((item) => item.tipo === 'grupo').length;
  const topo = `${menu.itens.length} ${menu.itens.length === 1 ? 'item' : 'itens'} no topo`;
  return grupos > 0 ? `${topo}, ${grupos} ${grupos === 1 ? 'grupo' : 'grupos'}` : topo;
}

export type ResultadoDoMenu = { ok: true } | { ok: false; problemas: string[] };

/**
 * Grava o menu do órgão. Página própria só entra se for do órgão (as de outro órgão o RLS
 * esconde, e elas contam como excluídas). Sem mudança, nada é gravado nem registrado.
 */
export async function salvarMenuDoOrgao(orgaoId: string, autor: AutorDaAlteracao, dados: unknown): Promise<ResultadoDoMenu> {
  return comOrgao(orgaoId, async (tx): Promise<ResultadoDoMenu> => {
    const config = await tx.orgaoConfig.findUnique({ where: { orgaoId }, select: { menu: true, template: true, templateVersao: true } });
    if (!config) return { ok: false, problemas: ['O órgão não foi encontrado.'] };
    const proprias = await tx.pagina.findMany({ where: { orgaoId, slug: { not: PAGINA_INICIAL } }, select: { id: true } });
    const problemas = problemasDoMenu(dados, {
      paginasProntas: paginasProntas(config.template, config.templateVersao),
      paginasProprias: new Set(proprias.map((pagina) => pagina.id)),
    });
    const menu = lerMenu(dados);
    if (problemas.length > 0 || !menu) return { ok: false, problemas: problemas.length > 0 ? problemas : ['O menu não pôde ser lido.'] };

    const antes = lerMenu(config.menu);
    if (JSON.stringify(antes) === JSON.stringify(menu)) return { ok: true };
    await tx.orgaoConfig.update({ where: { orgaoId }, data: { menu: comoJson(menu) } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'menu.alterado',
      entidade: 'orgao_config',
      entidadeId: orgaoId,
      resumo: `Alterou o menu do portal (${resumoDoMenu(menu)})`,
      antes: { menu: comoJson(antes) },
      depois: { menu: comoJson(menu) },
    });
    return { ok: true };
  });
}

/** O menu volta ao padrão do template (o que o órgão montou fica no histórico). */
export async function voltarAoMenuPadrao(orgaoId: string, autor: AutorDaAlteracao): Promise<boolean> {
  return comOrgao(orgaoId, async (tx) => {
    const config = await tx.orgaoConfig.findUnique({ where: { orgaoId }, select: { menu: true } });
    const antes = lerMenu(config?.menu);
    if (!config || !antes) return false;
    // Coluna JSON vazia é o NULL do banco (`DbNull`), não o valor JSON `null`.
    await tx.orgaoConfig.update({ where: { orgaoId }, data: { menu: Prisma.DbNull } });
    await registrarAuditoria(tx, orgaoId, autor, {
      acao: 'menu.padrao',
      entidade: 'orgao_config',
      entidadeId: orgaoId,
      resumo: 'Voltou o menu do portal ao padrão do template',
      antes: { menu: comoJson(antes) },
    });
    return true;
  });
}
