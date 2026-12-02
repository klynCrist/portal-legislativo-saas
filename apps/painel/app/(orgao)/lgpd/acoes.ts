'use server';

import { iniciarAnaliseDaSolicitacao, responderSolicitacao } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { pdfDoFormulario } from '@/lib/arquivos';
import { autorDaRequisicao } from '@/lib/autor';
import type { EstadoFormulario } from '@/lib/formulario';
import { ERROS_DA_SOLICITACAO, lerRespostaDaSolicitacao } from '@/lib/lgpd';
import { podeAtenderLgpd } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** Toda action confere o papel de novo: a página não basta (a action pode ser chamada direto). */
async function exigirLgpd() {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderLgpd(papel)) notFound();
  return { sessao, orgaoId, autor: await autorDaRequisicao(sessao) };
}

/** Feito: volta para a página da solicitação com o aviso do que aconteceu. */
function concluir(id: string, feito: string): never {
  revalidatePath('/lgpd');
  revalidatePath('/');
  redirect(`/lgpd/${id}?feito=${feito}`);
}

export async function iniciarAnaliseDaSolicitacaoNoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { orgaoId, autor } = await exigirLgpd();
  const id = String(formData.get('id') ?? '');
  const resultado = await iniciarAnaliseDaSolicitacao(orgaoId, autor, id);
  if (!resultado.ok) return { erros: { geral: ERROS_DA_SOLICITACAO[resultado.erro].mensagem } };
  concluir(id, 'em-analise');
}

/**
 * Responde a solicitação, com PDF opcional (ex.: a cópia dos dados). O PDF enviado
 * volta nos valores se o resto do formulário tiver erro: ninguém envia de novo.
 */
export async function responderSolicitacaoNoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId, autor } = await exigirLgpd();
  const id = String(formData.get('id') ?? '');
  const { pdf, erro: erroDoPdf } = await pdfDoFormulario(formData, orgaoId, sessao.user.id);
  const leitura = lerRespostaDaSolicitacao(formData);
  const valores = { ...leitura.valores, ...pdf };
  if (erroDoPdf) return { erros: { arquivo: erroDoPdf }, valores };
  if (!leitura.ok) return { erros: leitura.erros, valores };

  const resultado = await responderSolicitacao(orgaoId, autor, id, {
    decisao: leitura.decisao,
    resposta: leitura.resposta,
    arquivoId: pdf.arquivoId || null,
  });
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DA_SOLICITACAO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores };
  }
  concluir(id, 'respondida');
}
