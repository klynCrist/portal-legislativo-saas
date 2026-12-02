import type { Metadata } from 'next';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { exigirOrgao } from '@/lib/orgao';
import { FormularioConsultaDaSolicitacao } from './FormularioConsultaDaSolicitacao';

export const metadata: Metadata = { title: 'Acompanhar solicitação sobre seus dados' };

interface PaginaProps {
  params: Promise<{ host: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ConsultaDaSolicitacao({ params, searchParams }: PaginaProps) {
  await exigirOrgao(params);
  // Só o protocolo pode vir no endereço; a chave nunca (ficaria no histórico do navegador).
  const protocolo = (await searchParams).protocolo;

  return (
    <>
      <CabecalhoDaPagina
        titulo="Acompanhar solicitação sobre seus dados"
        rotuloNaTrilha="Acompanhar"
        trilha={[
          { href: '/privacidade', rotulo: 'Privacidade e proteção de dados' },
          { href: '/privacidade/solicitacao', rotulo: 'Solicitação' },
        ]}
        descricao={<p>Informe o protocolo e a chave de consulta que apareceram quando você enviou a solicitação.</p>}
      />
      <FormularioConsultaDaSolicitacao protocoloInicial={typeof protocolo === 'string' ? protocolo.slice(0, 30) : ''} />
    </>
  );
}
