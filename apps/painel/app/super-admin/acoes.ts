'use server';

import { criarConvite, implantarOrgao, obterPrismaPlataforma } from '@portal/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { exigirSuperAdmin } from '@/lib/sessao';
import { normalizarCnpj, slugValido, UFS } from '@/lib/validacao';

export interface EstadoFormulario {
  erros?: Record<string, string>;
  mensagem?: string;
  valores?: Record<string, string>;
}

const email = z.string().trim().toLowerCase().pipe(z.email({ error: 'Informe um e-mail válido.' }));

const esquemaOrgao = z.object({
  nome: z.string().trim().min(5, { error: 'Informe o nome oficial do órgão.' }).max(200),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine(slugValido, { error: 'Use letras minúsculas, números e hífen (ex.: camara-cuiaba).' }),
  cnpj: z.string().transform((valor, contexto) => {
    const normalizado = normalizarCnpj(valor);
    if (!normalizado) {
      contexto.addIssue({ code: 'custom', message: 'CNPJ inválido.' });
      return z.NEVER;
    }
    return normalizado;
  }),
  uf: z.enum(UFS, { error: 'Escolha a UF.' }),
  municipio: z.string().trim().min(2, { error: 'Informe o município.' }).max(100),
  emailAdmin: email,
});

const CAMPOS_DO_ORGAO = ['nome', 'slug', 'cnpj', 'uf', 'municipio', 'emailAdmin'] as const;

function primeiroErroPorCampo(erro: z.ZodError): Record<string, string> {
  return Object.fromEntries(
    Object.entries(z.flattenError(erro).fieldErrors).map(([campo, mensagens]) => [
      campo,
      (mensagens as string[] | undefined)?.[0] ?? 'Valor inválido.',
    ]),
  );
}

/** Implanta um órgão e já cria o convite do primeiro administrador. */
export async function criarOrgao(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const sessao = await exigirSuperAdmin();
  const valores = Object.fromEntries(CAMPOS_DO_ORGAO.map((campo) => [campo, String(formData.get(campo) ?? '')]));
  const resultado = esquemaOrgao.safeParse(valores);
  if (!resultado.success) return { erros: primeiroErroPorCampo(resultado.error), valores };

  const dados = resultado.data;
  const plataforma = obterPrismaPlataforma();
  if (await plataforma.organization.findUnique({ where: { slug: dados.slug }, select: { id: true } })) {
    return { erros: { slug: 'Esse endereço já está em uso.' }, valores };
  }
  if (await plataforma.orgaoConfig.findUnique({ where: { cnpj: dados.cnpj }, select: { orgaoId: true } })) {
    return { erros: { cnpj: 'Já existe um órgão com esse CNPJ.' }, valores };
  }

  const orgaoId = await implantarOrgao(plataforma, {
    nome: dados.nome,
    slug: dados.slug,
    cnpj: dados.cnpj,
    uf: dados.uf,
    municipio: dados.municipio,
  });
  await criarConvite(plataforma, {
    orgaoId,
    email: dados.emailAdmin,
    papel: 'admin',
    convidadoPorId: sessao.user.id,
  });

  revalidatePath('/super-admin');
  redirect(`/super-admin/orgaos/${orgaoId}`);
}

const esquemaStatus = z.enum(['IMPLANTACAO', 'ATIVO', 'SUSPENSO', 'BLOQUEADO', 'ENCERRADO']);

export async function alterarStatusContrato(
  _anterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  await exigirSuperAdmin();
  const orgaoId = String(formData.get('orgaoId') ?? '');
  const status = esquemaStatus.safeParse(formData.get('status'));
  if (!status.success) return { erros: { status: 'Escolha um status.' } };

  const plataforma = obterPrismaPlataforma();
  const contrato = await plataforma.contrato.findFirst({ where: { orgaoId }, orderBy: { criadoEm: 'desc' } });
  if (!contrato) return { mensagem: 'Órgão sem contrato.' };

  // A suspensão começa a contar os 30 dias na primeira vez; o bloqueio mantém a data.
  const suspensoEm =
    status.data === 'SUSPENSO' || status.data === 'BLOQUEADO' ? (contrato.suspensoEm ?? new Date()) : null;

  await plataforma.contrato.update({ where: { id: contrato.id }, data: { status: status.data, suspensoEm } });
  revalidatePath(`/super-admin/orgaos/${orgaoId}`);
  revalidatePath('/super-admin');
  return { mensagem: 'Status do contrato atualizado.' };
}

export async function novoConvite(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const sessao = await exigirSuperAdmin();
  const orgaoId = String(formData.get('orgaoId') ?? '');
  const valor = String(formData.get('email') ?? '');
  const resultado = email.safeParse(valor);
  if (!resultado.success) return { erros: { email: 'Informe um e-mail válido.' }, valores: { email: valor } };

  const plataforma = obterPrismaPlataforma();
  if (!(await plataforma.organization.findUnique({ where: { id: orgaoId }, select: { id: true } }))) {
    return { mensagem: 'Órgão não encontrado.' };
  }
  await criarConvite(plataforma, {
    orgaoId,
    email: resultado.data,
    papel: 'admin',
    convidadoPorId: sessao.user.id,
  });
  revalidatePath(`/super-admin/orgaos/${orgaoId}`);
  return { mensagem: 'Convite criado. Copie o link na lista e envie para a pessoa.' };
}
