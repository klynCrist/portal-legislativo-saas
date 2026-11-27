import { PRAZO_DO_ESIC_DIAS, PRAZO_DO_RECURSO_DIAS, PRAZO_PARA_RECORRER_DIAS, PRORROGACAO_DO_ESIC_DIAS } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AtendimentoExterno } from '@/components/AtendimentoExterno';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
import { exigirOrgao } from '@/lib/orgao';
import { chaveDoTurnstile } from '@/lib/turnstile';
import { FormularioPedido } from './FormularioPedido';

export const metadata: Metadata = { title: 'e-SIC: pedido de acesso à informação' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

export default async function Esic({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const { esic } = orgao.modulos;
  if (esic.modo === 'EXTERNO' && esic.link) {
    return (
      <>
        <CabecalhoDaPagina
          titulo="e-SIC: pedido de acesso à informação"
          rotuloNaTrilha="e-SIC"
          descricao={
            <p>
              Qualquer pessoa pode pedir informações à {orgao.nomeOficial}, sem precisar dizer por quê (Lei de Acesso à
              Informação, Lei nº 12.527/2011).
            </p>
          }
        />
        <AtendimentoExterno modulo="esic" link={esic.link} nomeDoOrgao={orgao.nomeOficial} />
      </>
    );
  }

  const passos = [
    { titulo: 'Faça o pedido', texto: 'Diga qual informação você quer. Não é preciso explicar o motivo.' },
    {
      titulo: 'Guarde o protocolo e a chave',
      texto: 'Com os dois você acompanha o pedido e lê a resposta. Eles também chegam no e-mail que você informar.',
    },
    {
      titulo: 'Receba a resposta',
      texto: `Em até ${PRAZO_DO_ESIC_DIAS} dias, prorrogáveis por mais ${PRORROGACAO_DO_ESIC_DIAS} com justificativa. Você recebe um aviso por e-mail quando ela sair.`,
    },
    {
      titulo: 'Recorra, se precisar',
      texto: `Não concordou? Você tem ${PRAZO_PARA_RECORRER_DIAS} dias para recorrer, e a autoridade superior decide em ${PRAZO_DO_RECURSO_DIAS}.`,
    },
  ];

  return (
    <>
      <CabecalhoDaPagina
        titulo="e-SIC: pedido de acesso à informação"
        rotuloNaTrilha="e-SIC"
        descricao={
          <p>
            Qualquer pessoa pode pedir informações à {orgao.nomeOficial}, sem precisar dizer por quê (Lei de Acesso à
            Informação, Lei nº 12.527/2011). Antes de pedir, veja se a informação já está na{' '}
            <Link href="/transparencia" className="link">
              Transparência
            </Link>
            .
          </p>
        }
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/e-sic/consulta" className="botao botao-secundario">
            <Icone nome="busca" className="size-4" />
            Já tem um protocolo? Acompanhe o seu pedido
          </Link>
          <Link href="/e-sic/relatorio" className="botao botao-secundario">
            <Icone nome="grafico" className="size-4" />
            Relatório de pedidos
          </Link>
        </div>
      </CabecalhoDaPagina>

      {/* Formulário e, ao lado (embaixo, com a tela estreita ou a fonte grande), como funciona. */}
      <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
        <div className="min-w-0 grow-[3] basis-[30rem]">
          <FormularioPedido chaveTurnstile={chaveDoTurnstile()} />
        </div>

        <aside aria-labelledby="titulo-como-funciona" className="cartao grow basis-72 p-6">
          <h2 id="titulo-como-funciona" className="font-serif text-xl font-semibold text-tinta">
            Como funciona
          </h2>
          <ol className="mt-5 space-y-5">
            {passos.map((passo, i) => (
              <li key={passo.titulo} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="a11y-hc-fundo flex size-8 shrink-0 items-center justify-center rounded-full bg-primaria font-serif font-semibold text-primaria-texto"
                >
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="font-semibold text-tinta">{passo.titulo}</h3>
                  <p className="mt-1 text-sm text-tinta-suave">{passo.texto}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 border-t border-linha pt-5 text-sm text-tinta-suave">
            Reclamação, denúncia ou sugestão vão pela{' '}
            <Link href="/ouvidoria" className="link">
              Ouvidoria
            </Link>
            . Seus dados ficam com a equipe que atende o pedido; saiba mais em{' '}
            <Link href="/privacidade" className="link">
              Privacidade e proteção de dados
            </Link>
            .
          </p>
        </aside>
      </div>
    </>
  );
}
