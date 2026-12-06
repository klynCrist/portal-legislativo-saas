import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { exigirOrgao } from '@/lib/orgao';

export const metadata: Metadata = { title: 'Privacidade e proteção de dados' };

interface PaginaProps {
  params: Promise<{ host: string }>;
}

const TITULO = 'font-serif text-2xl font-semibold text-tinta';
const LISTA = 'mt-4 list-disc space-y-2.5 pl-6 marker:text-tinta-fraca';

export default async function Privacidade({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const { encarregado } = orgao;

  return (
    <>
      <CabecalhoDaPagina
        titulo="Privacidade e proteção de dados"
        rotuloNaTrilha="Privacidade"
        descricao={
          <p>
            A {orgao.nomeOficial} trata dados pessoais de acordo com a Lei Geral de Proteção de Dados Pessoais (Lei nº
            13.709/2018).
          </p>
        }
      />

      <div className="max-w-3xl space-y-12 text-lg leading-relaxed text-tinta">
        <section aria-labelledby="titulo-navegacao">
          <h2 id="titulo-navegacao" className={TITULO}>
            Navegação no portal
          </h2>
          <ul className={LISTA}>
            <li>O portal não usa cookies de rastreamento nem de publicidade.</li>
            <li>As preferências de acessibilidade (tamanho da fonte e contraste) e o aviso de cookies ficam guardados só no seu navegador.</li>
            <li>
              O tradutor VLibras é carregado do serviço oficial do governo federal (vlibras.gov.br) e segue a política de privacidade
              desse serviço.
            </li>
            <li>
              Vídeos do YouTube e o mapa do Google Maps só são carregados quando você clica para assistir ou para mostrar o mapa.
              A partir daí, o YouTube e o Google podem registrar o acesso, conforme a política de privacidade desses serviços.
            </li>
          </ul>
        </section>

        <section aria-labelledby="titulo-ouvidoria">
          <h2 id="titulo-ouvidoria" className={TITULO}>
            Ouvidoria
          </h2>
          <ul className={LISTA}>
            <li>
              Na manifestação, a Câmara recebe o que você escreve e, se você se identificar, o nome, o e-mail e o telefone. Esses
              dados servem só para receber, apurar e responder a manifestação, como manda a Lei nº 13.460/2017 (LGPD, art. 7º, II e
              III).
            </li>
            <li>A identificação fica com a equipe que atende a Ouvidoria e não é divulgada. Você pode se manifestar sem se identificar.</li>
            <li>
              Com e-mail, você recebe a confirmação (com o protocolo e a chave de consulta) e um aviso a cada passo do atendimento. O
              texto da resposta não vai por e-mail: fica só na consulta.
            </li>
            <li>
              O endereço IP de quem envia é guardado como registro de acesso, para a segurança do canal (Marco Civil da Internet, art.
              15).
            </li>
            <li>
              A chave de consulta não fica guardada no portal: só você a tem, na tela e no e-mail de confirmação. Ela sai da fila de
              envio assim que o e-mail parte.
            </li>
          </ul>
        </section>

        <section aria-labelledby="titulo-esic">
          <h2 id="titulo-esic" className={TITULO}>
            Pedidos de informação (e-SIC)
          </h2>
          <ul className={LISTA}>
            <li>
              No pedido, a Câmara recebe o nome, o e-mail, o telefone (se informado) e o que você pede. A Lei de Acesso à
              Informação exige a identificação (Lei nº 12.527/2011, art. 10), mas não o motivo do pedido. Esses dados servem só
              para atender o pedido e o recurso (LGPD, art. 7º, II e III).
            </li>
            <li>
              A identificação fica com a equipe que atende o e-SIC e não é divulgada. O relatório público de pedidos mostra só
              números, sem dados de quem pediu.
            </li>
            <li>
              O e-mail recebe a confirmação (com o protocolo e a chave de consulta) e os avisos de prorrogação, resposta e recurso. O
              texto da resposta não vai por e-mail: fica só na consulta.
            </li>
            <li>
              O endereço IP de quem envia é guardado como registro de acesso, para a segurança do canal (Marco Civil da Internet, art.
              15). A chave de consulta não fica guardada no portal; sai da fila de envio assim que o e-mail parte.
            </li>
          </ul>
        </section>

        <section aria-labelledby="titulo-direitos">
          <h2 id="titulo-direitos" className={TITULO}>
            Seus direitos
          </h2>
          <p className="mt-4">
            Pela LGPD (art. 18), você pode pedir a confirmação de que seus dados são tratados, o acesso a eles, a correção, a
            anonimização ou a eliminação, entre outros direitos. O pedido é sem custo, e a resposta sai em até 15 dias.
          </p>
          <p className="mt-5">
            <Link href="/privacidade/solicitacao" className="botao botao-primario">
              Fazer uma solicitação sobre seus dados
            </Link>
          </p>
          <ul className={LISTA}>
            <li>
              Na solicitação, a Câmara recebe o nome, o e-mail, o telefone (se informado) e o que você pede. Esses dados servem
              só para localizar os seus dados e responder (LGPD, art. 7º, II); o IP de quem envia fica como registro de acesso.
            </li>
            <li>
              Você recebe a confirmação, com o protocolo e a chave de consulta, e um aviso quando houver resposta. O texto da
              resposta fica só na consulta.
            </li>
          </ul>
        </section>

        <section aria-labelledby="titulo-encarregado" className="cartao p-6 sm:p-7">
          <h2 id="titulo-encarregado" className="font-serif text-xl font-semibold text-tinta">
            Encarregado pelo tratamento de dados
          </h2>
          {encarregado.nome || encarregado.email ? (
            <p className="mt-3">
              {encarregado.nome ?? 'Encarregado de dados'}
              {encarregado.email ? (
                <>
                  {' '}
                  ·{' '}
                  <a href={`mailto:${encarregado.email}`} className="link break-all">
                    {encarregado.email}
                  </a>
                </>
              ) : null}
            </p>
          ) : (
            <p className="mt-3 text-tinta-suave">
              Para assuntos de proteção de dados, fale com a Câmara pelos canais de atendimento informados no rodapé.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
