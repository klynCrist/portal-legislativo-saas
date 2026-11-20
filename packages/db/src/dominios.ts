import { obterPrisma } from './cliente';

const SLUG_VALIDO = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * Se o host é um endereço padrão (`{slug}.<vitrines>`), devolve o slug do órgão.
 * Subdomínios mais profundos (`www.camarax.<vitrines>`) não são endereços padrão.
 */
export function slugDoEnderecoPadrao(host: string, dominioVitrines: string | undefined): string | null {
  if (!dominioVitrines) return null;
  const sufixo = `.${dominioVitrines.toLowerCase()}`;
  if (!host.endsWith(sufixo)) return null;
  const slug = host.slice(0, -sufixo.length);
  return SLUG_VALIDO.test(slug) ? slug : null;
}

/** Órgão dono do host: pelo endereço padrão (slug) ou por um domínio próprio cadastrado. */
export async function encontrarOrgaoIdPorHost(
  host: string,
  dominioVitrines: string | undefined,
): Promise<string | null> {
  const prisma = obterPrisma();
  const slug = slugDoEnderecoPadrao(host, dominioVitrines);

  if (slug) {
    const orgao = await prisma.organization.findUnique({ where: { slug }, select: { id: true } });
    return orgao?.id ?? null;
  }

  const dominio = await prisma.dominio.findUnique({ where: { host }, select: { orgaoId: true } });
  return dominio?.orgaoId ?? null;
}
