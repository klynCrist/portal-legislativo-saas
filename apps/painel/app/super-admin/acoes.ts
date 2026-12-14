'use server';

import {
  aplicarMudancaDoContrato,
  atualizarIdentidadeDoOrgao,
  criarConvite,
  implantarOrgao,
  modulosDoContrato,
  obterPrismaPlataforma,
  paraJson,
  registrarAuditoria,
} from '@portal/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { guardarArquivo } from '@/lib/arquivos';
import { autorDaRequisicao } from '@/lib/autor';
import { mudarStatusDoContrato, prorrogarBloqueioDoContrato } from '@/lib/avisos/contratos';
import { type EstadoFormulario, primeiroErroPorCampo } from '@/lib/formulario';
import { lerCores } from '@/lib/identidade';
import { descreverModulo, lerModulos } from '@/lib/modulos';
import { exigirSuperAdmin } from '@/lib/sessao';
import { normalizarCnpj, slugValido, UFS } from '@/lib/validacao';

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
  await registrarAuditoria(plataforma, orgaoId, await autorDaRequisicao(sessao), {
    acao: 'orgao.implantado',
    entidade: 'orgao',
    entidadeId: orgaoId,
    resumo: `Equipe WWS implantou o órgão “${dados.nome}” e convidou ${dados.emailAdmin} para administrar`,
    depois: { nome: dados.nome, slug: dados.slug, cnpj: dados.cnpj, uf: dados.uf, municipio: dados.municipio },
  });

  revalidatePath('/super-admin');
  redirect(`/super-admin/orgaos/${orgaoId}`);
}

const esquemaStatus = z.enum(['IMPLANTACAO', 'ATIVO', 'SUSPENSO', 'BLOQUEADO', 'ENCERRADO']);

function revalidarOrgao(orgaoId: string) {
  revalidatePath(`/super-admin/orgaos/${orgaoId}`);
  revalidatePath('/super-admin');
}

/**
 * Situação do contrato pelas regras da suspensão (`lib/suspensao.ts`): suspender manda o
 * aviso do dia 0 e conta 30 dias; reativar devolve tudo e avisa; o bloqueio vem sozinho.
 */
export async function alterarStatusContrato(
  _anterior: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const sessao = await exigirSuperAdmin();
  const orgaoId = String(formData.get('orgaoId') ?? '');
  const status = esquemaStatus.safeParse(formData.get('status'));
  if (!status.success) return { erros: { status: 'Escolha um status.' } };

  const resultado = await mudarStatusDoContrato(orgaoId, await autorDaRequisicao(sessao), status.data);
  if (!resultado.ok) return { erros: { status: resultado.erro } };
  revalidarOrgao(orgaoId);
  return { mensagem: resultado.mensagem };
}

/** Novo prazo para o bloqueio (negociação): também devolve o acesso a um órgão já bloqueado. */
export async function prorrogarBloqueio(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const sessao = await exigirSuperAdmin();
  const orgaoId = String(formData.get('orgaoId') ?? '');
  const dia = String(formData.get('novoBloqueio') ?? '').trim();
  const resultado = await prorrogarBloqueioDoContrato(orgaoId, await autorDaRequisicao(sessao), dia);
  if (!resultado.ok) return { erros: { novoBloqueio: resultado.erro }, valores: { novoBloqueio: dia } };
  revalidarOrgao(orgaoId);
  return { mensagem: resultado.mensagem };
}

const nomeDoContato = z.string().trim().max(120, { error: 'O nome pode ter até 120 caracteres.' });
const emailDoContato = z
  .string()
  .trim()
  .toLowerCase()
  .refine((valor) => valor === '' || z.email().safeParse(valor).success, { error: 'Informe um e-mail válido.' });
const esquemaContatos = z.object({ gestorNome: nomeDoContato, gestorEmail: emailDoContato, fiscalNome: nomeDoContato, fiscalEmail: emailDoContato });

/** Gestor e fiscal do contrato, indicados pela Câmara: recebem os avisos de suspensão. */
export async function salvarContatosDoContrato(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const sessao = await exigirSuperAdmin();
  const orgaoId = String(formData.get('orgaoId') ?? '');
  const valores = Object.fromEntries(['gestorNome', 'gestorEmail', 'fiscalNome', 'fiscalEmail'].map((campo) => [campo, String(formData.get(campo) ?? '')]));
  const lido = esquemaContatos.safeParse(valores);
  if (!lido.success) return { erros: primeiroErroPorCampo(lido.error), valores };

  const resultado = await aplicarMudancaDoContrato(obterPrismaPlataforma(), orgaoId, await autorDaRequisicao(sessao), {
    dados: {
      gestorNome: lido.data.gestorNome || null,
      gestorEmail: lido.data.gestorEmail || null,
      fiscalNome: lido.data.fiscalNome || null,
      fiscalEmail: lido.data.fiscalEmail || null,
    },
    auditoria: { acao: 'contrato.contatos_alterados', resumo: 'Equipe WWS alterou os contatos do contrato (gestor e fiscal)' },
  });
  if (resultado === 'nao-encontrado') return { mensagem: 'Órgão sem contrato.' };
  revalidarOrgao(orgaoId);
  return { mensagem: resultado === 'sem-alteracao' ? 'Os contatos já estavam assim.' : 'Contatos do contrato salvos.' };
}

/** Ouvidoria e e-SIC no portal ou em outro sistema (link externo), no contrato mais recente. */
export async function alterarModulos(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const sessao = await exigirSuperAdmin();
  const orgaoId = String(formData.get('orgaoId') ?? '');
  const leitura = lerModulos(formData);
  if (!leitura.ok) return { erros: leitura.erros, valores: leitura.valores };

  const plataforma = obterPrismaPlataforma();
  const contrato = await plataforma.contrato.findFirst({ where: { orgaoId }, orderBy: { criadoEm: 'desc' } });
  if (!contrato) return { mensagem: 'Órgão sem contrato.' };

  const antes = modulosDoContrato(contrato);
  const { ouvidoria, esic } = leitura.modulos;
  if (JSON.stringify(antes) === JSON.stringify(leitura.modulos)) return { mensagem: 'Os módulos já estavam assim.' };

  await plataforma.contrato.update({
    where: { id: contrato.id },
    data: { ouvidoria: ouvidoria.modo, ouvidoriaLink: ouvidoria.link, esic: esic.modo, esicLink: esic.link },
  });
  await registrarAuditoria(plataforma, orgaoId, await autorDaRequisicao(sessao), {
    acao: 'contrato.modulos_alterados',
    entidade: 'contrato',
    entidadeId: contrato.id,
    resumo: `Equipe WWS mudou os módulos: ${descreverModulo('ouvidoria', ouvidoria)}; ${descreverModulo('esic', esic)}`,
    antes: paraJson(antes),
    depois: paraJson(leitura.modulos),
  });
  revalidatePath(`/super-admin/orgaos/${orgaoId}`);
  return { mensagem: 'Módulos salvos. A vitrine e o painel do órgão já seguem a mudança.' };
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
  await registrarAuditoria(plataforma, orgaoId, await autorDaRequisicao(sessao), {
    acao: 'convite.criado',
    entidade: 'convite',
    resumo: `Equipe WWS convidou ${resultado.data} para administrar o órgão`,
    depois: { email: resultado.data, papel: 'admin' },
  });
  revalidatePath(`/super-admin/orgaos/${orgaoId}`);
  return { mensagem: 'Convite criado. Copie o link na lista e envie para a pessoa.' };
}

/**
 * Identidade e tema (Fase 6d): cores primária e de destaque e o brasão. O brasão passa
 * pelo mesmo processamento das outras imagens (tipo pelo conteúdo, sem metadados, SVG
 * recusado) e fica guardado como arquivo do órgão; o enviado antes continua guardado.
 */
export async function alterarIdentidade(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const sessao = await exigirSuperAdmin();
  const orgaoId = String(formData.get('orgaoId') ?? '');
  const cores = lerCores(formData);
  if (!cores.ok) return { erros: cores.erros, valores: cores.valores };
  const valores = { corPrimaria: cores.corPrimaria, corDestaque: cores.corDestaque };

  const plataforma = obterPrismaPlataforma();
  const atual = await plataforma.orgaoConfig.findUnique({ where: { orgaoId }, select: { brasaoArquivoId: true } });
  if (!atual) return { erros: { geral: 'Órgão não encontrado.' }, valores };

  let brasaoArquivoId = formData.get('removerBrasao') === 'on' ? null : atual.brasaoArquivoId;
  const enviado = formData.get('brasao');
  if (enviado instanceof File && enviado.size > 0) {
    const envio = await guardarArquivo(orgaoId, sessao.user.id, enviado, 'imagem');
    if (!envio.ok) return { erros: { brasao: envio.mensagem }, valores };
    brasaoArquivoId = envio.id;
  }

  const resultado = await atualizarIdentidadeDoOrgao(plataforma, orgaoId, await autorDaRequisicao(sessao), {
    corPrimaria: cores.corPrimaria,
    corDestaque: cores.corDestaque,
    brasaoArquivoId,
  });
  switch (resultado) {
    case 'nao-encontrado':
      return { erros: { geral: 'Órgão não encontrado.' }, valores };
    case 'brasao-invalido':
      return { erros: { brasao: 'O brasão precisa ser uma imagem deste órgão. Envie de novo.' }, valores };
    case 'sem-alteracao':
      return { mensagem: 'A identidade já estava assim.', valores };
    case 'alterada':
      revalidatePath(`/super-admin/orgaos/${orgaoId}`);
      revalidatePath('/super-admin');
      return { mensagem: 'Identidade salva. A vitrine e o painel do órgão já mostram a mudança.', valores };
  }
}
