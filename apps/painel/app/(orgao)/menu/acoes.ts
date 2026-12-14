'use server';

import { salvarMenuDoOrgao, voltarAoMenuPadrao } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { autorDaRequisicao } from '@/lib/autor';
import { podeEditarMenu } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** Bem mais do que um menu de 10 itens com grupos de 12 ocupa. */
const TAMANHO_MAXIMO_DO_MENU = 50_000;

export type RespostaDoMenu = { ok: true; mensagem: string } | { ok: false; problemas: string[] };

const SO_QUEM_PODE = 'Só responsável e administradores mudam o menu do portal.';

/** Grava o menu do portal (Fase 8b). A conferência é a mesma do editor, no banco. */
export async function salvarMenu(dados: unknown): Promise<RespostaDoMenu> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarMenu(papel)) return { ok: false, problemas: [SO_QUEM_PODE] };
  let tamanho: number;
  try {
    tamanho = JSON.stringify(dados ?? null).length;
  } catch {
    // Valor que nem vira JSON (ex.: BigInt): não veio do editor.
    return { ok: false, problemas: ['O menu não pôde ser lido.'] };
  }
  if (tamanho > TAMANHO_MAXIMO_DO_MENU) return { ok: false, problemas: ['O menu ficou grande demais.'] };

  const resultado = await salvarMenuDoOrgao(orgaoId, await autorDaRequisicao(sessao), dados);
  if (!resultado.ok) return resultado;
  revalidatePath('/menu');
  return { ok: true, mensagem: 'Menu salvo: o portal já mostra o menu novo.' };
}

/** O menu volta ao padrão do template; o que o órgão tinha montado fica no histórico. */
export async function voltarAoPadrao(): Promise<RespostaDoMenu> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarMenu(papel)) return { ok: false, problemas: [SO_QUEM_PODE] };
  await voltarAoMenuPadrao(orgaoId, await autorDaRequisicao(sessao));
  revalidatePath('/menu');
  return { ok: true, mensagem: 'O menu voltou ao padrão do template.' };
}
