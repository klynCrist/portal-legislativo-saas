'use server';

import { registrarCiencia } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { podeVerAvisosDoContrato } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

/** "Estou ciente" do último aviso de suspensão (responsável e administradores). Fica registrado, sem volta. */
export async function confirmarCiencia(formData: FormData): Promise<void> {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeVerAvisosDoContrato(papel)) return;
  const avisoId = String(formData.get('avisoId') ?? '');
  if (!avisoId) return;
  await registrarCiencia(orgaoId, { id: sessao.user.id, nome: sessao.user.name, email: sessao.user.email }, avisoId);
  revalidatePath('/', 'layout');
}
