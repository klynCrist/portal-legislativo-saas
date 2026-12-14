'use server';

import {
  imagensDaPagina,
  normalizarPagina,
  type ProblemaDaPagina,
  problemasDaPagina,
  TAMANHO_MAXIMO_DA_PAGINA,
  type TipoDePagina,
} from '@portal/blocos';
import {
  type ConflitoDeRascunho,
  descartarRascunhoDaPagina,
  imagensPorChave,
  PAGINA_INICIAL,
  problemaDoEnderecoDaPagina,
  publicarPagina,
  restaurarVersaoDaPagina,
  salvarRascunhoDaPagina,
} from '@portal/db';
import { revalidatePath } from 'next/cache';
import { autorDaRequisicao } from '@/lib/autor';
import { paraRascunho } from '@/lib/construtor/dados';
import { limparTextosRicos } from '@/lib/construtor/texto-rico';
import { podeEditarPagina, podePublicarPagina } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/**
 * As ações servem à página inicial e às páginas próprias (Fase 8a): a tela manda o
 * endereço, e o banco só acha a página dentro do órgão da sessão (RLS).
 */
function enderecoDePagina(slug: unknown): slug is string {
  return typeof slug === 'string' && (slug === PAGINA_INICIAL || problemaDoEnderecoDaPagina(slug) === null);
}

function tipoDa(slug: string): TipoDePagina {
  return slug === PAGINA_INICIAL ? 'inicial' : 'propria';
}

/** Recarrega o construtor desta página e a lista de páginas. */
function recarregar(slug: string): void {
  revalidatePath(slug === PAGINA_INICIAL ? '/pagina-inicial' : `/paginas/${slug}`);
  revalidatePath('/paginas');
}

/** Outra pessoa salvou o rascunho no meio: quem e quando, para o construtor avisar. */
export interface ConflitoNoConstrutor {
  ok: false;
  erro: 'conflito';
  rascunhoEm: string | null;
  rascunhoPor: string | null;
}

export type RespostaDoRascunho =
  | { ok: true; rascunhoEm: string }
  | ConflitoNoConstrutor
  | { ok: false; erro: 'grande-demais' | 'sem-permissao' | 'nao-encontrado' };

export type RespostaDaPublicacao =
  | { ok: true; publicadaEm: string }
  | { ok: false; erro: 'problemas'; problemas: ProblemaDaPagina[] }
  | ConflitoNoConstrutor
  | { ok: false; erro: 'sem-permissao' | 'nao-encontrado' };

/** Instante que o construtor manda (texto ISO); qualquer outra coisa vale como "sem rascunho". */
function instante(valor: unknown): Date | null {
  if (typeof valor !== 'string' || !valor) return null;
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? null : data;
}

/**
 * Imagens da página que não estão na biblioteca do órgão (apagadas, de outro órgão ou que
 * não são imagem): a chave guardada no bloco não é conferida pelo banco, então a
 * publicação confere aqui, dentro do órgão.
 */
async function imagensQueFaltam(orgaoId: string, dados: unknown): Promise<ProblemaDaPagina[]> {
  const usadas = imagensDaPagina(dados);
  if (usadas.length === 0) return [];
  const existentes = await imagensPorChave(
    orgaoId,
    usadas.map((imagem) => imagem.chave),
  );
  return usadas
    .filter((imagem) => !existentes.has(imagem.chave))
    .map(({ blocoId, bloco, onde }) => ({ blocoId, bloco, mensagem: `${onde}: a imagem não está mais na biblioteca; escolha outra.` }));
}

function conflito(resultado: ConflitoDeRascunho): ConflitoNoConstrutor {
  return {
    ok: false,
    erro: 'conflito',
    rascunhoEm: resultado.rascunhoEm?.toISOString() ?? null,
    rascunhoPor: resultado.rascunhoPor,
  };
}

/**
 * Rascunho salvo sozinho pelo construtor, a cada pausa na edição. Guarda o que a pessoa
 * montou, mesmo pela metade (atalho sem link, título apagado): a conferência é na hora de
 * publicar. `esperado` é o instante do último rascunho que este construtor viu.
 */
export async function salvarRascunho(slug: string, dados: unknown, esperado: string | null): Promise<RespostaDoRascunho> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarPagina(papel)) return { ok: false, erro: 'sem-permissao' };
  if (!enderecoDePagina(slug)) return { ok: false, erro: 'nao-encontrado' };

  const rascunho = paraRascunho(dados);
  if (JSON.stringify(rascunho).length > TAMANHO_MAXIMO_DA_PAGINA) return { ok: false, erro: 'grande-demais' };

  const resultado = await salvarRascunhoDaPagina(orgaoId, slug, await autorDaRequisicao(sessao), rascunho, instante(esperado));
  if (resultado.ok) return { ok: true, rascunhoEm: resultado.rascunhoEm.toISOString() };
  return resultado.erro === 'conflito' ? conflito(resultado) : { ok: false, erro: 'nao-encontrado' };
}

/**
 * Publica (só responsável e administradores): confere os blocos com as mesmas regras da
 * vitrine e grava a página normalizada. Com problema, nada muda e a tela mostra a lista.
 */
export async function publicar(slug: string, dados: unknown, esperado: string | null): Promise<RespostaDaPublicacao> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podePublicarPagina(papel)) return { ok: false, erro: 'sem-permissao' };
  if (!enderecoDePagina(slug)) return { ok: false, erro: 'nao-encontrado' };

  const tipo = tipoDa(slug);
  const rascunho = paraRascunho(dados);
  const problemas = [...problemasDaPagina(rascunho, tipo), ...(await imagensQueFaltam(orgaoId, rascunho))];
  if (problemas.length > 0) return { ok: false, erro: 'problemas', problemas };

  const pagina = limparTextosRicos(normalizarPagina(rascunho, tipo));
  const resultado = await publicarPagina(orgaoId, slug, await autorDaRequisicao(sessao), pagina, instante(esperado));
  if (!resultado.ok) return resultado.erro === 'conflito' ? conflito(resultado) : { ok: false, erro: 'nao-encontrado' };
  recarregar(slug);
  return { ok: true, publicadaEm: resultado.publicadaEm.toISOString() };
}

/** Descarta o rascunho: o construtor volta à página publicada. */
export async function descartarRascunho(slug: string): Promise<void> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarPagina(papel) || !enderecoDePagina(slug)) return;
  await descartarRascunhoDaPagina(orgaoId, slug, await autorDaRequisicao(sessao));
  recarregar(slug);
}

/** Traz uma versão publicada de volta como rascunho (o publicado não muda até alguém publicar). */
export async function restaurarVersao(slug: string, versaoId: string): Promise<{ ok: boolean }> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarPagina(papel) || !enderecoDePagina(slug) || typeof versaoId !== 'string') return { ok: false };
  const resultado = await restaurarVersaoDaPagina(orgaoId, slug, versaoId, await autorDaRequisicao(sessao));
  if (resultado.ok) recarregar(slug);
  return { ok: resultado.ok };
}
