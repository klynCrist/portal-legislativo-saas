import { PRAZO_DA_OUVIDORIA_DIAS, TIPO_DE_MANIFESTACAO } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AtendimentoExterno } from '@/components/AtendimentoExterno';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
import { exigirOrgao } from '@/lib/orgao';
import { chaveDoTurnstile } from '@/lib/turnstile';
import { FormularioManifestacao } from './FormularioManifestacao';

export const metadata: Metadata = { title: 'Ouvidoria' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

export default async function Ouvidoria({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const descricao = (
    <p>
      Canal para reclamações, denúncias, sugestões, elogios e solicitações sobre os serviços da {orgao.nomeOficial} (Lei nº
      13.460/2017).
    </p>
  );
  const { ouvidoria } = orgao.modulos;
  if (ouvidoria.modo === 'EXTERNO' && ouvidoria.link) {
    return (
      <>
        <CabecalhoDaPagina titulo="Ouvidoria" descricao={descricao} />
        <AtendimentoExterno modulo="ouvidoria" link={ouvidoria.link} nomeDoOrgao={orgao.nomeOficial} />
      </>
    );
  }

  const tipos = Object.entries(TIPO_DE_MANIFESTACAO).map(([valor, tipo]) => ({ valor, ...tipo }));
  const passos = [
    { titulo: 'Escreva a manifestação', texto: 'Escolha o tipo, conte o que aconteceu e, se quiser, identifique-se.' },
    {
      titulo: 'Guarde o protocolo e a chave',
      texto: 'Ao enviar, você recebe um número de protocolo e uma chave para acompanhar a resposta. Se informar o e-mail, eles chegam lá também.',
    },
    {
      titulo: 'Receba a resposta',
      texto: `A resposta vem em até ${PRAZO_DA_OUVIDORIA_DIAS} dias. Esse prazo pode ser prorrogado uma vez, por mais ${PRAZO_DA_OUVIDORIA_DIAS} dias, com justificativa. Com e-mail, você recebe um aviso quando ela sair.`,
    },
  ];

  return (
    <>
      <CabecalhoDaPagina titulo="Ouvidoria" descricao={descricao}>
        <Link href="/ouvidoria/consulta" className="botao botao-secundario">
          <Icone nome="busca" className="size-4" />
          Já tem um protocolo? Acompanhe a sua manifestação
        </Link>
      </CabecalhoDaPagina>

      {/* Formulário e, ao lado (embaixo, com a tela estreita ou a fonte grande), como funciona. */}
      <div className="flex flex-wrap items-start gap-x-12 gap-y-10">
        <div className="min-w-0 grow-[3] basis-[30rem]">
          <FormularioManifestacao tipos={tipos} chaveTurnstile={chaveDoTurnstile()} />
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
            Seus dados ficam com a equipe da Ouvidoria e não são divulgados. Saiba mais em{' '}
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
