import { randomUUID } from 'node:crypto';
import type { PrismaClient } from './generated/prisma/client';

export const VALIDADE_DO_CONVITE_DIAS = 7;

export interface DadosDoConvite {
  orgaoId: string;
  email: string;
  papel: 'admin' | 'member';
  convidadoPorId: string;
}

/**
 * Convida alguém para um órgão, cancelando convites pendentes anteriores do
 * mesmo e-mail. Grava direto na tabela do Better Auth porque, na implantação,
 * quem convida é o Super Admin, que não é membro do órgão. O aceite passa pela
 * API do Better Auth, que confere e-mail, validade e status.
 */
export async function criarConvite(plataforma: PrismaClient, dados: DadosDoConvite) {
  const email = dados.email.trim().toLowerCase();
  const [, convite] = await plataforma.$transaction([
    plataforma.invitation.updateMany({
      where: { organizationId: dados.orgaoId, email, status: 'pending' },
      data: { status: 'canceled' },
    }),
    plataforma.invitation.create({
      data: {
        id: randomUUID(),
        organizationId: dados.orgaoId,
        email,
        role: dados.papel,
        status: 'pending',
        expiresAt: new Date(Date.now() + VALIDADE_DO_CONVITE_DIAS * 24 * 60 * 60 * 1000),
        inviterId: dados.convidadoPorId,
      },
    }),
  ]);
  return convite;
}
