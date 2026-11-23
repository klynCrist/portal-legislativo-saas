'use server';

import { atualizarDadosDoOrgao } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { autorDaRequisicao } from '@/lib/autor';
import { CAMPOS_DO_ORGAO, lerFormularioDoOrgao } from '@/lib/dados-do-orgao';
import { type EstadoFormulario, valoresDoFormulario } from '@/lib/formulario';
import { podeEditarDadosDoOrgao } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** Só responsável e administradores (a página também confere: a action pode ser chamada direto). */
export async function salvarDadosDoOrgao(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarDadosDoOrgao(papel)) notFound();

  const leitura = lerFormularioDoOrgao(formData);
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const resultado = await atualizarDadosDoOrgao(orgaoId, await autorDaRequisicao(sessao), leitura.dados);
  if (!resultado.ok) {
    return {
      erros: { geral: 'Os dados deste órgão não foram encontrados. Recarregue a página.' },
      valores: valoresDoFormulario(formData, CAMPOS_DO_ORGAO),
    };
  }
  revalidatePath('/dados-do-orgao');
  return { mensagem: 'Dados salvos. O portal já mostra as mudanças.' };
}
