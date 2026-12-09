import { listarProximosEventos } from '@portal/db';
import { primeiroParagrafo } from '@portal/ui/texto-rico';
import Link from 'next/link';
import { Icone } from '@/components/Icone';
import { chaveDoDia, inicioDoDia } from '@/lib/agenda';
import { fusoDaUf } from '@/lib/datas';
import { ListaDeEventos } from './ListaDeEventos';
import type { PropsDoComponente } from './tipos';

/** Abertura: quem é o órgão, o que vem pela frente na agenda e como participar. Traz o `h1` da página. */
export async function Abertura({ orgao, id, props }: PropsDoComponente<'Abertura'>) {
  const fuso = fusoDaUf(orgao.uf);
  // Desde o começo de hoje: a sessão que começou às 9h continua na lista durante o dia.
  const eventos = props.mostrarAgenda ? await listarProximosEventos(orgao.id, inicioDoDia(chaveDoDia(new Date(), fuso), fuso), 3) : [];
  const resumo = props.resumo || primeiroParagrafo(orgao.textoSobre);

  return (
    <section aria-labelledby={`titulo-${id}`} className="sangria sobre-primaria a11y-hc-fundo bg-primaria text-primaria-texto">
      <div className="container-portal flex flex-wrap items-center gap-x-14 gap-y-10 py-14 sm:py-20">
        <div className="grow-[3] basis-[26rem]">
          <p className="rotulo">
            Poder Legislativo · {orgao.municipio}/{orgao.uf}
          </p>
          <h1 id={`titulo-${id}`} className="mt-4 font-serif text-4xl font-semibold tracking-[-0.02em] sm:text-5xl">
            {orgao.nomeOficial}
          </h1>
          {resumo ? <p className="mt-6 max-w-[38rem] text-lg">{resumo}</p> : null}
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/sobre" className="botao botao-invertido">
              Conheça a Câmara
              <Icone nome="seta-direita" className="size-4" />
            </Link>
            <Link href="/ouvidoria" className="botao botao-contorno">
              Fale com a Ouvidoria
            </Link>
          </div>
        </div>

        {eventos.length > 0 ? (
          <section
            aria-labelledby={`titulo-${id}-agenda`}
            className="superficie a11y-hc-fundo grow-[2] basis-80 rounded-2xl bg-white p-6 text-tinta shadow-flutuante sm:p-7"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id={`titulo-${id}-agenda`} className="font-serif text-xl font-semibold">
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
        ) : props.mostrarAgenda && orgao.sessoesOrdinarias ? (
          <div className="superficie a11y-hc-fundo grow-[2] basis-80 rounded-2xl bg-white p-6 text-tinta shadow-flutuante sm:p-7">
            <p className="flex items-center gap-2 font-serif text-xl font-semibold">
              <Icone nome="calendario" className="text-primaria-forte" />
              Sessões ordinárias
            </p>
            <p className="mt-2 text-tinta-suave">{orgao.sessoesOrdinarias}</p>
            <Link href="/agenda" className="link mt-4 inline-block text-sm font-semibold">
              Ver a agenda
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
