import Link from 'next/link';
import { Icone } from '@/components/Icone';

const TEXTOS = {
  ouvidoria: {
    titulo: 'A Ouvidoria funciona em outro sistema',
    texto: (orgao: string, host: string) =>
      `A Ouvidoria da ${orgao} é atendida em ${host}. Lá você registra reclamações, denúncias, sugestões, elogios e solicitações e acompanha a resposta.`,
    botao: 'Ir para a Ouvidoria',
    consulta: '/ouvidoria/consulta',
    antes: 'Registrou uma manifestação neste portal antes da mudança?',
  },
  esic: {
    titulo: 'O e-SIC funciona em outro sistema',
    texto: (orgao: string, host: string) =>
      `Os pedidos de acesso à informação da ${orgao} são atendidos em ${host}. Lá você faz o pedido, acompanha a resposta e recorre.`,
    botao: 'Ir para o e-SIC',
    consulta: '/e-sic/consulta',
    antes: 'Fez um pedido neste portal antes da mudança?',
  },
} as const;

/**
 * Ouvidoria ou e-SIC num sistema que a Câmara já usa (ex.: Fala.BR), conforme o
 * contrato: no lugar do formulário, o caminho até lá. A consulta continua para os
 * protocolos registrados no portal antes da mudança.
 */
export function AtendimentoExterno({ modulo, link, nomeDoOrgao }: { modulo: keyof typeof TEXTOS; link: string; nomeDoOrgao: string }) {
  const textos = TEXTOS[modulo];
  const host = new URL(link).host;
  return (
    <section aria-labelledby="titulo-outro-sistema" className="cartao max-w-3xl p-6 sm:p-8">
      <h2 id="titulo-outro-sistema" className="font-serif text-2xl font-semibold text-tinta">
        {textos.titulo}
      </h2>
      <p className="mt-3 text-tinta-suave">{textos.texto(nomeDoOrgao, host)}</p>
      <a href={link} rel="noopener" className="botao botao-primario mt-6">
        {textos.botao}
        <Icone nome="externo" className="size-4" />
        <span className="sr-only"> (site externo: {host})</span>
      </a>
      <p className="mt-6 border-t border-linha pt-5 text-sm text-tinta-suave">
        {textos.antes}{' '}
        <Link href={textos.consulta} className="link">
          Acompanhe pela consulta
        </Link>
        , com o protocolo e a chave.
      </p>
    </section>
  );
}
