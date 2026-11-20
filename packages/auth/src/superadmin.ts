import { obterPrisma } from '@portal/db';
import { type Auth, PAPEL_SUPER_ADMIN } from './config';

export interface DadosDoSuperAdmin {
  email: string;
  nome: string;
  senha: string;
}

/**
 * Cria (ou promove) um super admin da equipe WWS. Usa o adaptador interno do
 * Better Auth, que não passa pela regra de "cadastro só por convite".
 */
export async function criarSuperAdmin(auth: Auth, dados: DadosDoSuperAdmin): Promise<string> {
  if (dados.senha.length < 12) throw new Error('A senha do super admin precisa de 12 caracteres ou mais.');

  const email = dados.email.trim().toLowerCase();
  const contexto = await auth.$context;
  const existente = await contexto.internalAdapter.findUserByEmail(email);

  if (existente) {
    await obterPrisma().user.update({
      where: { id: existente.user.id },
      data: { role: PAPEL_SUPER_ADMIN },
    });
    return existente.user.id;
  }

  const usuario = await contexto.internalAdapter.createUser(
    { email, name: dados.nome, emailVerified: true, role: PAPEL_SUPER_ADMIN },
    { method: 'admin' },
  );
  await contexto.internalAdapter.linkAccount({
    userId: usuario.id,
    providerId: 'credential',
    accountId: usuario.id,
    password: await contexto.password.hash(dados.senha),
  });
  return usuario.id;
}
