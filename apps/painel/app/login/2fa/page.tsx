import { DIAS_DISPOSITIVO_CONFIAVEL } from '@portal/auth';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { TelaDeEntrada } from '@/components/TelaDeEntrada';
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
    <TelaDeEntrada
      titulo="Verificação em duas etapas"
      descricao="Digite o código de 6 dígitos que aparece no aplicativo autenticador."
    >
      <FormularioSegundoFator destino={destino} diasConfiavel={DIAS_DISPOSITIVO_CONFIAVEL} />
    </TelaDeEntrada>
  );
}
