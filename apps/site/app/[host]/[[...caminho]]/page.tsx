import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { resolverOrgao } from '@/lib/orgao';

interface PaginaProps {
  params: Promise<{ host: string; caminho?: string[] }>;
}

export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const { host } = await params;
  const orgao = await resolverOrgao(host);
  return { title: orgao?.nomeOficial ?? 'Portal' };
}

export default async function PaginaDoPortal({ params }: PaginaProps) {
  const { host, caminho = [] } = await params;
  const orgao = await resolverOrgao(host);
  if (!orgao) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-2xl font-semibold">{orgao.nomeOficial}</h1>
      <p className="mt-2 text-gray-700">Portal em construção.</p>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-gray-700">
        <dt className="font-medium">Domínio</dt>
        <dd>{host}</dd>
        <dt className="font-medium">Caminho</dt>
        <dd>/{caminho.join('/')}</dd>
      </dl>
    </div>
  );
}
