import type { ResumoDeEvento } from '@portal/db';
import { quandoAcontece } from '@/lib/agenda';
import { comMaiuscula } from '@/lib/texto';

interface CartaoEventoProps {
  evento: ResumoDeEvento;
  fuso: string;
  /** Nível do título: 3 dentro de uma seção (agenda, página inicial). */
  nivel?: 2 | 3;
  /** Sem descrição nem transmissão, para a página inicial. */
  compacto?: boolean;
}

/** Evento da agenda. O selo com dia e mês é só visual: a data completa está no texto. */
export function CartaoEvento({ evento, fuso, nivel = 3, compacto = false }: CartaoEventoProps) {
  const Titulo = nivel === 2 ? 'h2' : 'h3';
  const dia = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', timeZone: fuso }).format(evento.inicio);
  const mes = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: fuso }).format(evento.inicio).replace('.', '');

  return (
    // flex-wrap: com a fonte grande, o texto desce para baixo do selo em vez de vazar.
    <article className="flex h-full flex-wrap gap-4 rounded-lg border border-gray-300 p-4">
      <div
        aria-hidden="true"
        className="a11y-hc-fundo flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded bg-primaria text-primaria-texto"
      >
        <span className="text-2xl font-bold leading-none">{dia}</span>
        <span className="text-xs font-semibold uppercase">{mes}</span>
      </div>
      <div className="min-w-[50%] grow-999 basis-0">
        {evento.tipo ? <p className="text-sm font-medium text-primaria-forte">{evento.tipo}</p> : null}
        <Titulo className="text-lg font-semibold text-gray-900">{evento.titulo}</Titulo>
        <p className="mt-1 text-sm text-gray-800">
          <time dateTime={evento.inicio.toISOString()}>{comMaiuscula(quandoAcontece(evento.inicio, evento.fim, fuso))}</time>
        </p>
        {evento.local ? <p className="text-sm text-gray-800">Local: {evento.local}</p> : null}
        {evento.descricao && !compacto ? <p className="mt-2 text-gray-800">{evento.descricao}</p> : null}
        {evento.linkTransmissao && !compacto ? (
          <p className="mt-2">
            <a href={evento.linkTransmissao} className="font-medium text-primaria-forte underline hover:no-underline">
              Assistir à transmissão<span className="sr-only"> de {evento.titulo}</span>
            </a>
          </p>
        ) : null}
      </div>
    </article>
  );
}
