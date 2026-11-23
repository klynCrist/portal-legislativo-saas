'use server';

import { arquivarManifestacao, iniciarAnalise, prorrogarPrazo, responderManifestacao } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { autorDaRequisicao } from '@/lib/autor';
import type { EstadoFormulario } from '@/lib/formulario';
import { podeAtenderOuvidoria } from '@/lib/orgao';
import { ERROS_DA_OUVIDORIA, lerTextoDoAtendimento } from '@/lib/ouvidoria';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** Toda action confere o papel de novo: a página não basta (a action pode ser chamada direto). */
async function exigirOuvidoria() {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderOuvidoria(papel)) notFound();
  return { orgaoId, autor: await autorDaRequisicao(sessao) };
}

/** Feito: volta para a página da manifestação com o aviso do que aconteceu. */
function concluir(id: string, feito: string): never {
  revalidatePath('/ouvidoria');
  revalidatePath('/');
  redirect(`/ouvidoria/${id}?feito=${feito}`);
}

export async function iniciarAnaliseDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { orgaoId, autor } = await exigirOuvidoria();
  const id = String(formData.get('id') ?? '');
  const resultado = await iniciarAnalise(orgaoId, autor, id);
  if (!resultado.ok) return { erros: { geral: ERROS_DA_OUVIDORIA[resultado.erro] } };
  concluir(id, 'em-analise');
}

export async function responderDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { orgaoId, autor } = await exigirOuvidoria();
  const id = String(formData.get('id') ?? '');
  const leitura = lerTextoDoAtendimento(formData, 'resposta', 10, 10_000, 'a resposta');
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };
  const resultado = await responderManifestacao(orgaoId, autor, id, leitura.texto);
  if (!resultado.ok) return { erros: { geral: ERROS_DA_OUVIDORIA[resultado.erro] }, valores: { resposta: leitura.texto } };
  concluir(id, 'respondida');
}

export async function prorrogarDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { orgaoId, autor } = await exigirOuvidoria();
  const id = String(formData.get('id') ?? '');
  const leitura = lerTextoDoAtendimento(formData, 'justificativa', 10, 2000, 'a justificativa');
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };
  const resultado = await prorrogarPrazo(orgaoId, autor, id, leitura.texto);
  if (!resultado.ok) return { erros: { geral: ERROS_DA_OUVIDORIA[resultado.erro] }, valores: { justificativa: leitura.texto } };
  concluir(id, 'prorrogada');
}

export async function arquivarDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { orgaoId, autor } = await exigirOuvidoria();
  const id = String(formData.get('id') ?? '');
  const leitura = lerTextoDoAtendimento(formData, 'motivo', 10, 2000, 'o motivo');
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };
  const resultado = await arquivarManifestacao(orgaoId, autor, id, leitura.texto);
  if (!resultado.ok) return { erros: { geral: ERROS_DA_OUVIDORIA[resultado.erro] }, valores: { motivo: leitura.texto } };
  concluir(id, 'arquivada');
}
