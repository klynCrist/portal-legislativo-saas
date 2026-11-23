import type { Metadata } from 'next';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { exigirOrgao } from '@/lib/orgao';
import { FormularioConsultaDoPedido } from './FormularioConsultaDoPedido';

export const metadata: Metadata = { title: 'Acompanhar pedido de informação' };

interface PaginaProps {
  params: Promise<{ host: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ConsultaDoEsic({ params, searchParams }: PaginaProps) {
  await exigirOrgao(params);
  // Só o protocolo pode vir no endereço; a chave nunca (ficaria no histórico do navegador).
  const protocolo = (await searchParams).protocolo;

  return (
    <>
      <CabecalhoDaPagina
        titulo="Acompanhar pedido de informação"
        rotuloNaTrilha="Acompanhar pedido"
        trilha={[{ href: '/e-sic', rotulo: 'e-SIC' }]}
        descricao={
          <p>
            Informe o protocolo e a chave de consulta que apareceram quando você enviou o pedido. É aqui também que você
            recorre, se não concordar com a resposta.
          </p>
        }
      />
      <FormularioConsultaDoPedido protocoloInicial={typeof protocolo === 'string' ? protocolo.slice(0, 30) : ''} />
    </>
  );
}
