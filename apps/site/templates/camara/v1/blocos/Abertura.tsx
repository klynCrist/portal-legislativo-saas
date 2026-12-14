import { listarProximosEventos } from '@portal/db';
import { primeiroParagrafo } from '@portal/ui/texto-rico';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icone } from '@/components/Icone';
import { chaveDoDia, inicioDoDia } from '@/lib/agenda';
import { fusoDaUf } from '@/lib/datas';
import { FundoDaFaixa } from './FundoDaFaixa';
import { ListaDeEventos } from './ListaDeEventos';
import type { PropsDoComponente } from './tipos';

/** O cartão branco ao lado do título: próximos eventos ou, sem eles, o horário das sessões. */
function CartaoDaAgenda({ flutuante, children }: { flutuante: boolean; children: ReactNode }) {
  return (
    <div
      className={`superficie a11y-hc-fundo w-full grow-[2] basis-80 rounded-[1.75rem] bg-white p-6 text-tinta shadow-flutuante ring-1 ring-black/5 sm:p-7 ${
        // Flutuando: a margem negativa tira o pé do cartão de dentro da faixa, e ele invade o branco de baixo.
        flutuante ? 'mb-[calc(-1*(var(--sobra)+3rem))]' : ''
      }`}
    >
      {children}
    </div>
  );
}

/**
 * Abertura: quem é o órgão, o que vem pela frente na agenda e como participar. Traz o `h1`
 * da página. A faixa termina em curva e o cartão da agenda pode flutuar sobre ela, saindo
 * da faixa (`cartaoFlutuante`); para isso o bloco reserva embaixo o espaço que o cartão ocupa.
 */
export async function Abertura({ orgao, id, props }: PropsDoComponente<'Abertura'>) {
  const fuso = fusoDaUf(orgao.uf);
  // Desde o começo de hoje: a sessão que começou às 9h continua na lista durante o dia.
  const eventos = props.mostrarAgenda ? await listarProximosEventos(orgao.id, inicioDoDia(chaveDoDia(new Date(), fuso), fuso), 3) : [];
  const resumo = props.resumo || primeiroParagrafo(orgao.textoSobre);
  const temCartao = eventos.length > 0 || Boolean(props.mostrarAgenda && orgao.sessoesOrdinarias);
  const flutuante = props.cartaoFlutuante && temCartao;

  return (
    // O espaço de baixo é do cartão que sai da faixa (margem negativa nele, preenchimento aqui).
    <div className={flutuante ? 'pb-(--sobra) [--sobra:4rem] sm:[--sobra:4.5rem]' : ''}>
      <section aria-labelledby={`titulo-${id}`} className="sangria sobre-primaria relative isolate text-primaria-texto">
        <FundoDaFaixa fundo={props.fundo} className="curva-inferior inset-0" />
        <div
          className={`container-portal flex flex-wrap gap-x-14 gap-y-10 pt-14 sm:pt-20 ${
            flutuante ? 'items-end pb-12' : 'items-center pb-20 sm:pb-28'
          }`}
        >
          <div className={`grow-[3] basis-[26rem] ${flutuante ? 'sm:pb-20' : ''}`}>
            <p className="rotulo">
              Poder Legislativo · {orgao.municipio}/{orgao.uf}
            </p>
            <h1 id={`titulo-${id}`} className="mt-4 max-w-[18ch] font-serif text-4xl font-semibold tracking-[-0.02em] sm:text-5xl">
              {orgao.nomeOficial}
            </h1>
            {resumo ? <p className="mt-6 max-w-[38rem] text-lg leading-relaxed">{resumo}</p> : null}
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/sobre" className="botao botao-destaque group">
                Conheça a Câmara
                <Icone nome="seta-direita" className="size-4 transition-transform duration-300 ease-mola group-hover:translate-x-0.5" />
              </Link>
              <Link href="/ouvidoria" className="botao botao-contorno">
                Fale com a Ouvidoria
              </Link>
            </div>
          </div>

          {eventos.length > 0 ? (
            <CartaoDaAgenda flutuante={flutuante}>
              <section aria-labelledby={`titulo-${id}-agenda`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 id={`titulo-${id}-agenda`} className="flex items-center gap-2.5 text-lg font-bold tracking-[-0.01em]">
                    <span aria-hidden="true" className="a11y-hc-fundo flex size-9 items-center justify-center rounded-full bg-primaria/10 text-primaria-forte">
                      <Icone nome="calendario" className="size-[1.125rem]" />
                    </span>
                    Próximos eventos
                  </h2>
                  <Link href="/agenda" className="link text-sm font-semibold">
                    Agenda completa
                  </Link>
                </div>
                <div className="mt-2">
                  <ListaDeEventos eventos={eventos} fuso={fuso} />
                </div>
              </section>
            </CartaoDaAgenda>
          ) : temCartao ? (
            <CartaoDaAgenda flutuante={flutuante}>
              <p className="flex items-center gap-2.5 text-lg font-bold">
                <span aria-hidden="true" className="a11y-hc-fundo flex size-9 items-center justify-center rounded-full bg-primaria/10 text-primaria-forte">
                  <Icone nome="calendario" className="size-[1.125rem]" />
                </span>
                Sessões ordinárias
              </p>
              <p className="mt-3 text-tinta-suave">{orgao.sessoesOrdinarias}</p>
              <Link href="/agenda" className="link mt-4 inline-block text-sm font-semibold">
                Ver a agenda
              </Link>
            </CartaoDaAgenda>
          ) : null}
        </div>
      </section>
    </div>
  );
}
