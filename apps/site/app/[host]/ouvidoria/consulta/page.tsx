import type { Metadata } from 'next';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { exigirOrgao } from '@/lib/orgao';
import { FormularioConsulta } from './FormularioConsulta';

export const metadata: Metadata = { title: 'Acompanhar manifestação' };

interface PaginaProps {
  params: Promise<{ host: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ConsultaDaOuvidoria({ params, searchParams }: PaginaProps) {
  await exigirOrgao(params);
  // Só o protocolo pode vir no endereço; a chave nunca (ficaria no histórico do navegador).
  const protocolo = (await searchParams).protocolo;

  return (
    <>
      <CabecalhoDaPagina
        titulo="Acompanhar manifestação"
        trilha={[{ href: '/ouvidoria', rotulo: 'Ouvidoria' }]}
        descricao={<p>Informe o protocolo e a chave de consulta que apareceram quando você enviou a manifestação.</p>}
      />
      <FormularioConsulta protocoloInicial={typeof protocolo === 'string' ? protocolo.slice(0, 30) : ''} />
    </>
  );
}
