'use server';

import { obterAuth } from '@portal/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { exigirSessao } from './sessao';

export async function sair() {
  const cabecalhos = await headers();
  await obterAuth().api.signOut({ headers: cabecalhos });
  redirect('/login');
}

/** Troca o órgão ativo. O Better Auth recusa se a pessoa não for membro do órgão. */
export async function definirOrgaoAtivo(formData: FormData) {
  await exigirSessao();
  const cabecalhos = await headers();
  await obterAuth().api.setActiveOrganization({
    body: { organizationId: String(formData.get('orgaoId') ?? '') },
    headers: cabecalhos,
  });
  redirect('/');
}
