'use server';

import { alterarCargoNaMesa, incluirNaMesa, tirarDaMesa } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { autorDaRequisicao } from '@/lib/autor';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { CAMPOS_DO_CARGO, ERROS_DA_MESA, lerFormularioDoCargo } from '@/lib/mesa';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** O cargo aparece também na lista e na página de cada vereador e no início. */
function revalidarMesa() {
  revalidatePath('/mesa-diretora');
  revalidatePath('/vereadores', 'layout');
  revalidatePath('/');
}

export async function incluirNaMesaDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const leitura = lerFormularioDoCargo(formData, true);
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const resultado = await incluirNaMesa(orgaoId, await autorDaRequisicao(sessao), leitura.vereadorId, leitura.dados);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DA_MESA[resultado.erro];
    return { erros: { [campo]: mensagem }, valores: valoresDoFormulario(formData, CAMPOS_DO_CARGO) };
  }
  revalidarMesa();
  return { mensagem: 'Incluído na Mesa Diretora.' };
}

export async function alterarCargoDoPainel(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  const leitura = lerFormularioDoCargo(formData, false);
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const id = String(formData.get('id') ?? '');
  const resultado = await alterarCargoNaMesa(orgaoId, await autorDaRequisicao(sessao), id, leitura.dados);
  if (!resultado.ok) {
    const { campo, mensagem } = ERROS_DA_MESA[resultado.erro];
    return { erros: { [campo]: mensagem }, valores: valoresDoFormulario(formData, CAMPOS_DO_CARGO) };
  }
  revalidarMesa();
  return { mensagem: 'Cargo salvo.' };
}

export async function tirarDaMesaDoPainel(formData: FormData): Promise<void> {
  const { sessao, orgaoId } = await exigirOrgaoAtivo();
  await tirarDaMesa(orgaoId, await autorDaRequisicao(sessao), String(formData.get('id') ?? ''));
  revalidarMesa();
}
