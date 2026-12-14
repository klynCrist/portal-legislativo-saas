/**
 * Operações do editor do menu do portal (Fase 8b), sem mudar o menu recebido: cada uma
 * devolve a lista nova. Grupo só existe no topo; dentro dele, só links.
 */
import type { GrupoDoMenu, ItemDoMenu, LinkDoMenu } from '@portal/db/menu';

/** Para onde vai um link: o topo do menu ou um grupo (pelo id). */
export type Destino = { tipo: 'topo' } | { tipo: 'grupo'; id: string };

export interface PosicaoNoMenu {
  /** O grupo onde o item está (`null` no topo). */
  grupo: GrupoDoMenu | null;
  indice: number;
  total: number;
}

export function localizar(itens: readonly ItemDoMenu[], id: string): PosicaoNoMenu | null {
  const noTopo = itens.findIndex((item) => item.id === id);
  if (noTopo >= 0) return { grupo: null, indice: noTopo, total: itens.length };
  for (const item of itens) {
    if (item.tipo !== 'grupo') continue;
    const indice = item.itens.findIndex((link) => link.id === id);
    if (indice >= 0) return { grupo: item, indice, total: item.itens.length };
  }
  return null;
}

function trocar<T>(lista: readonly T[], de: number, para: number): T[] {
  const nova = [...lista];
  const [item] = nova.splice(de, 1);
  nova.splice(para, 0, item as T);
  return nova;
}

/** Sobe (-1) ou desce (+1) o item dentro de onde ele está; na ponta, nada muda. */
export function mover(itens: readonly ItemDoMenu[], id: string, passo: -1 | 1): ItemDoMenu[] {
  const posicao = localizar(itens, id);
  if (!posicao) return [...itens];
  const para = posicao.indice + passo;
  if (para < 0 || para >= posicao.total) return [...itens];
  if (!posicao.grupo) return trocar(itens, posicao.indice, para);
  const grupoId = posicao.grupo.id;
  return itens.map((item) => (item.tipo === 'grupo' && item.id === grupoId ? { ...item, itens: trocar(item.itens, posicao.indice, para) } : item));
}

/** Tira o item do menu (o grupo sai com os links dele). */
export function remover(itens: readonly ItemDoMenu[], id: string): ItemDoMenu[] {
  return itens
    .filter((item) => item.id !== id)
    .map((item) => (item.tipo === 'grupo' ? { ...item, itens: item.itens.filter((link) => link.id !== id) } : item));
}

/** Põe um link no fim do destino (topo ou grupo); grupo só entra no topo. */
export function incluir(itens: readonly ItemDoMenu[], novo: ItemDoMenu, destino: Destino): ItemDoMenu[] {
  if (destino.tipo === 'topo' || novo.tipo === 'grupo') return [...itens, novo];
  return itens.map((item) => (item.tipo === 'grupo' && item.id === destino.id ? { ...item, itens: [...item.itens, novo] } : item));
}

/** Leva um link para o topo ou para outro grupo (no fim da lista dele). */
export function moverPara(itens: readonly ItemDoMenu[], id: string, destino: Destino): ItemDoMenu[] {
  const posicao = localizar(itens, id);
  if (!posicao) return [...itens];
  const link = (posicao.grupo ? posicao.grupo.itens[posicao.indice] : itens[posicao.indice]) as ItemDoMenu;
  if (link.tipo === 'grupo') return [...itens];
  const mesmoLugar = destino.tipo === 'topo' ? !posicao.grupo : posicao.grupo?.id === destino.id;
  if (mesmoLugar) return [...itens];
  return incluir(remover(itens, id), link, destino);
}

/** Muda o texto (e, no link externo, o endereço) de um item. Texto vazio volta ao padrão da página. */
export function atualizar(itens: readonly ItemDoMenu[], id: string, mudanca: { rotulo?: string; url?: string }): ItemDoMenu[] {
  const aplicar = <T extends ItemDoMenu>(item: T): T => {
    if (item.id !== id) return item;
    const novo: T = { ...item };
    if (mudanca.rotulo !== undefined) Object.assign(novo, { rotulo: mudanca.rotulo });
    if (mudanca.url !== undefined && item.tipo === 'externo') Object.assign(novo, { url: mudanca.url });
    return novo;
  };
  return itens.map((item) => {
    const atualizado = aplicar(item);
    return atualizado.tipo === 'grupo' ? { ...atualizado, itens: atualizado.itens.map((link) => aplicar<LinkDoMenu>(link)) } : atualizado;
  });
}

/** Identificador de item novo (o banco aceita minúsculas, números e hífen). */
export function novoId(): string {
  return `m-${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}
