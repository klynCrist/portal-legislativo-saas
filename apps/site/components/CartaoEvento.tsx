import type { ResumoDeEvento } from '@portal/db';
import { quandoAcontece } from '@/lib/agenda';
import { comMaiuscula } from '@/lib/texto';
import { Icone } from './Icone';
import { SeloDaData } from './SeloDaData';

interface CartaoEventoProps {
  evento: ResumoDeEvento;
  fuso: string;
  /** Nível do título: 3 dentro de uma seção (agenda). */
  nivel?: 2 | 3;
}

/** Evento da agenda. O selo com dia e mês é só visual: a data completa está no texto. */
export function CartaoEvento({ evento, fuso, nivel = 3 }: CartaoEventoProps) {
  const Titulo = nivel === 2 ? 'h2' : 'h3';

  return (
    // flex-wrap: com a fonte grande, o texto desce para baixo do selo em vez de vazar.
    <article className="cartao flex h-full flex-wrap gap-x-5 gap-y-3 p-5 sm:p-6">
      <SeloDaData data={evento.inicio} fuso={fuso} />
      <div className="min-w-[50%] grow-999 basis-0">
        {evento.tipo ? <p className="rotulo text-primaria-forte">{evento.tipo}</p> : null}
        <Titulo className="mt-1 font-serif text-xl leading-snug font-semibold text-tinta">{evento.titulo}</Titulo>
        <p className="mt-3 flex items-start gap-2 text-sm text-tinta-suave">
          <Icone nome="relogio" className="mt-0.5 size-4 text-tinta-fraca" />
          <time dateTime={evento.inicio.toISOString()}>{comMaiuscula(quandoAcontece(evento.inicio, evento.fim, fuso))}</time>
        </p>
        {evento.local ? (
          <p className="mt-1.5 flex items-start gap-2 text-sm text-tinta-suave">
            <Icone nome="local" className="mt-0.5 size-4 text-tinta-fraca" />
            <span>
              <span className="sr-only">Local: </span>
              {evento.local}
            </span>
          </p>
        ) : null}
        {evento.descricao ? <p className="mt-3 text-tinta-suave">{evento.descricao}</p> : null}
        {evento.linkTransmissao ? (
          <p className="mt-4">
            <a href={evento.linkTransmissao} className="botao botao-secundario min-h-10 py-2 text-sm">
              <Icone nome="transmissao" className="size-4" />
              Assistir à transmissão<span className="sr-only"> de {evento.titulo}</span>
            </a>
          </p>
        ) : null}
      </div>
    </article>
  );
}
