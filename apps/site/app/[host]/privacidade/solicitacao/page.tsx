import { DIREITO_DO_TITULAR, PRAZO_DA_LGPD_DIAS } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
import { DIREITOS } from '@/lib/lgpd';
import { exigirOrgao } from '@/lib/orgao';
import { chaveDoTurnstile } from '@/lib/turnstile';
import { FormularioSolicitacao } from './FormularioSolicitacao';

export const metadata: Metadata = { title: 'Solicitação sobre seus dados pessoais' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

export default async function SolicitacaoDoTitular({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const direitos = DIREITOS.map((valor) => ({ valor, ...DIREITO_DO_TITULAR[valor] }));
  const passos = [
    { titulo: 'Diga o que você quer', texto: 'Escolha o direito, identifique-se e conte que dados são e o que pedir.' },
    {
      titulo: 'Guarde o protocolo e a chave',
      texto: 'Com os dois você acompanha a solicitação. Eles também chegam no e-mail que você informar.',
    },
    {
      titulo: 'Receba a resposta',
      texto: `Em até ${PRAZO_DA_LGPD_DIAS} dias (Lei 13.709/2018, art. 19). Você recebe um aviso por e-mail quando ela sair.`,
    },
  ];

  return (
    <>
      <CabecalhoDaPagina
        titulo="Solicitação sobre seus dados pessoais"
        rotuloNaTrilha="Solicitação"
        trilha={[{ href: '/privacidade', rotulo: 'Privacidade e proteção de dados' }]}
        descricao={
          <p>
            Pela Lei Geral de Proteção de Dados (Lei nº 13.709/2018, art. 18), você pode saber se a {orgao.nomeOficial} trata
            dados seus, ter acesso a eles, corrigi-los e pedir outras providências, sem custo.
          </p>
        }
      >
        <Link href="/privacidade/solicitacao/consulta" className="botao botao-secundario">
          <Icone nome="busca" className="size-4" />
          Já tem um protocolo? Acompanhe a sua solicitação
        </Link>
      </CabecalhoDaPagina>

      {/* Formulário e, ao lado (embaixo, com a tela estreita ou a fonte grande), como funciona. */}
      <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
        <div className="min-w-0 grow-[3] basis-[30rem]">
          <FormularioSolicitacao direitos={direitos} chaveTurnstile={chaveDoTurnstile()} />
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
            {orgao.encarregado.nome || orgao.encarregado.email ? (
              <>
                Encarregado pelos dados pessoais (LGPD, art. 41): {orgao.encarregado.nome ?? ''}
                {orgao.encarregado.nome && orgao.encarregado.email ? ', ' : null}
                {orgao.encarregado.email ? (
                  <a href={`mailto:${orgao.encarregado.email}`} className="link break-all">
                    {orgao.encarregado.email}
                  </a>
                ) : null}
                .{' '}
              </>
            ) : null}
            Saiba mais em{' '}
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
