import 'server-only';
import { obterPrisma } from '@portal/db';

export function linkDoConvite(id: string): string {
  return new URL(`/convite/${id}`, process.env.BETTER_AUTH_URL ?? 'http://localhost:3000').toString();
}

/** Convite pendente e dentro da validade, ou null. */
export async function buscarConviteValido(id: string) {
  const convite = await obterPrisma().invitation.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      status: true,
      expiresAt: true,
      organizationId: true,
      organization: { select: { name: true } },
    },
  });
  if (convite?.status !== 'pending' || convite.expiresAt <= new Date()) return null;
  return convite;
}
