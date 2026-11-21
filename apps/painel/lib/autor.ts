import 'server-only';
import type { AutorDaAlteracao } from '@portal/db';
import { headers } from 'next/headers';
import { ipDaRequisicao } from './requisicao';

/** Quem está alterando, para a auditoria: conta da sessão e IP da requisição. */
export async function autorDaRequisicao(sessao: { user: { id: string; name: string; email: string } }): Promise<AutorDaAlteracao> {
  return {
    usuarioId: sessao.user.id,
    nome: sessao.user.name,
    email: sessao.user.email,
    ip: ipDaRequisicao(await headers()),
  };
}
