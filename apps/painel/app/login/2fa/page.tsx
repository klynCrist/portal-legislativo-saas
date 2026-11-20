import { DIAS_DISPOSITIVO_CONFIAVEL } from '@portal/auth';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { destinoSeguro } from '@/lib/destino';
import { obterSessao } from '@/lib/sessao';
import { FormularioSegundoFator } from './FormularioSegundoFator';

export const metadata: Metadata = { title: 'Verificação em duas etapas' };

interface PaginaProps {
  searchParams: Promise<{ destino?: string | string[] }>;
}

export default async function PaginaSegundoFator({ searchParams }: PaginaProps) {
  const destino = destinoSeguro((await searchParams).destino);
  if (await obterSessao()) redirect(destino);

  return (
    <main id="conteudo" className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold">Verificação em duas etapas</h1>
      <p className="mt-2 text-gray-700">Digite o código de 6 dígitos que aparece no aplicativo autenticador.</p>
      <FormularioSegundoFator destino={destino} diasConfiavel={DIAS_DISPOSITIVO_CONFIAVEL} />
    </main>
  );
}
