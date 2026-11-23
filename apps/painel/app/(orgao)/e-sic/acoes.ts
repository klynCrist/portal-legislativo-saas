'use server';

import { decidirRecurso, iniciarAnaliseDoPedido, prorrogarPedido, responderPedido } from '@portal/db';
import { diaNoFuso, fusoDaUf } from '@portal/ui';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { pdfDoFormulario } from '@/lib/arquivos';
import { autorDaRequisicao } from '@/lib/autor';
import { ERROS_DO_PEDIDO, lerDecisaoDoRecurso, lerRespostaDoPedido } from '@/lib/esic';
import type { EstadoFormulario } from '@/lib/formulario';
import { obterMarcaDoOrgao, podeAtenderEsic } from '@/lib/orgao';
import { lerTextoDoAtendimento } from '@/lib/ouvidoria';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** Toda action confere o papel de novo: a página não basta (a action pode ser chamada direto). */
async function exigirEsic() {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderEsic(papel)) notFound();
  return { sessao, orgaoId, autor: await autorDaRequisicao(sessao) };
}

/** Feito: volta para a página do pedido com o aviso do que aconteceu. */
function concluir(id: string, feito: string): never {
  revalidatePath('/e-sic');
  revalidatePath('/');
  redirect(`/e-sic/${id}?feito=${feito}`);
}

export async function iniciarAnaliseNoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { orgaoId, autor } = await exigirEsic();
  const id = String(formData.get('id') ?? '');
  const resultado = await iniciarAnaliseDoPedido(orgaoId, autor, id);
  if (!resultado.ok) return { erros: { geral: ERROS_DO_PEDIDO[resultado.erro].mensagem } };
  concluir(id, 'em-analise');
}

export async function prorrogarNoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { orgaoId, autor } = await exigirEsic();
  const id = String(formData.get('id') ?? '');
  const leitura = lerTextoDoAtendimento(formData, 'justificativa', 10, 2000, 'a justificativa');
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };
  const resultado = await prorrogarPedido(orgaoId, autor, id, leitura.texto);
  if (!resultado.ok) return { erros: { geral: ERROS_DO_PEDIDO[resultado.erro].mensagem }, valores: { justificativa: leitura.texto } };
  concluir(id, 'prorrogado');
}

/**
 * Responde o pedido, com PDF opcional. O PDF enviado volta nos valores se o resto do
 * formulário tiver erro: ninguém envia de novo.
 */
export async function responderNoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId, autor } = await exigirEsic();
  const id = String(formData.get('id') ?? '');
  const { pdf, erro: erroDoPdf } = await pdfDoFormulario(formData, orgaoId, sessao.user.id);
  const leitura = lerRespostaDoPedido(formData);
  const valores = { ...leitura.valores, ...pdf };
  if (erroDoPdf) return { erros: { arquivo: erroDoPdf }, valores };
  if (!leitura.ok) return { erros: leitura.erros, valores };

  // O prazo do recurso (10 dias) conta a partir do dia da resposta, no fuso do órgão.
  const marca = await obterMarcaDoOrgao(orgaoId);
  const hoje = diaNoFuso(new Date(), fusoDaUf(marca?.uf ?? ''));
  const resultado = await responderPedido(
    orgaoId,
    autor,
    id,
    { decisao: leitura.decisao, resposta: leitura.resposta, arquivoId: pdf.arquivoId || null },
    hoje,
  );
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DO_PEDIDO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores };
  }
  concluir(id, 'respondido');
}

/** Decisão do recurso pela autoridade superior, com PDF opcional. */
export async function decidirRecursoNoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId, autor } = await exigirEsic();
  const id = String(formData.get('id') ?? '');
  const { pdf, erro: erroDoPdf } = await pdfDoFormulario(formData, orgaoId, sessao.user.id);
  const leitura = lerDecisaoDoRecurso(formData);
  const valores = { ...leitura.valores, ...pdf };
  if (erroDoPdf) return { erros: { arquivo: erroDoPdf }, valores };
  if (!leitura.ok) return { erros: leitura.erros, valores };

  const resultado = await decidirRecurso(orgaoId, autor, id, {
    decisao: leitura.decisao,
    resposta: leitura.resposta,
    arquivoId: pdf.arquivoId || null,
  });
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DO_PEDIDO[resultado.erro];
    return { erros: { [campo]: mensagem }, valores };
  }
  concluir(id, 'recurso-decidido');
}
