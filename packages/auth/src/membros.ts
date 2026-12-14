import { randomUUID } from 'node:crypto';
import { obterPrismaPlataforma } from '@portal/db';
import type { Auth } from './config';

export interface DadosDoMembro {
  email: string;
  nome: string;
  senha: string;
  orgaoId: string;
  /** `member` não exige 2FA; `admin` e `owner` exigem. */
  papel: 'member' | 'admin' | 'owner';
}

/**
 * Cria (ou reaproveita) uma conta e a vincula ao órgão. Fora da regra do convite:
 * só para desenvolvimento e testes (o script se recusa a rodar em produção).
 */
export async function criarMembro(auth: Auth, dados: DadosDoMembro): Promise<string> {
  if (dados.senha.length < 12) throw new Error('A senha precisa de 12 caracteres ou mais.');

  const email = dados.email.trim().toLowerCase();
  const contexto = await auth.$context;
  let usuarioId = (await contexto.internalAdapter.findUserByEmail(email))?.user.id;

  if (!usuarioId) {
    const usuario = await contexto.internalAdapter.createUser({ email, name: dados.nome, emailVerified: true }, { method: 'admin' });
    await contexto.internalAdapter.linkAccount({
      userId: usuario.id,
      providerId: 'credential',
      accountId: usuario.id,
      password: await contexto.password.hash(dados.senha),
    });
    usuarioId = usuario.id;
  }

  // O vínculo direto (sem convite) e a troca de papel são da plataforma: o papel do painel
  // só cria vínculo de convite aceito e não muda papel.
  const prisma = obterPrismaPlataforma();
  const vinculo = await prisma.member.findFirst({ where: { organizationId: dados.orgaoId, userId: usuarioId } });
  if (vinculo) {
    await prisma.member.update({ where: { id: vinculo.id }, data: { role: dados.papel } });
  } else {
    await prisma.member.create({
      data: { id: randomUUID(), organizationId: dados.orgaoId, userId: usuarioId, role: dados.papel, createdAt: new Date() },
    });
  }
  return usuarioId;
}
