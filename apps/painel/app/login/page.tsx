import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Brasao } from '@/components/Brasao';
import { destinoSeguro } from '@/lib/destino';
import { marcaDoDominio } from '@/lib/orgao';
import { obterSessao } from '@/lib/sessao';
import { FormularioLogin } from './FormularioLogin';

export const metadata: Metadata = { title: 'Entrar' };

interface PaginaProps {
  searchParams: Promise<{ dominio?: string | string[]; destino?: string | string[] }>;
}

export default async function PaginaLogin({ searchParams }: PaginaProps) {
  const { dominio, destino } = await searchParams;
  const destinoFinal = destinoSeguro(destino);

  if (await obterSessao()) redirect(destinoFinal);

  // Vindo de um portal (/admin → /login?dominio=...), mostra o órgão, se o domínio estiver cadastrado.
  const marca = await marcaDoDominio(typeof dominio === 'string' ? dominio : undefined);

  return (
    <main id="conteudo" className="mx-auto max-w-md px-4 py-16">
      {marca ? (
        <div className="mb-6 flex items-center gap-3">
          <Brasao marca={marca} tamanho={48} />
          <p className="font-semibold">{marca.nomeOficial}</p>
        </div>
      ) : null}
      <h1 className="text-2xl font-semibold">Entrar no painel</h1>
      <FormularioLogin destino={destinoFinal} />
    </main>
  );
}
