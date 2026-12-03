import type { ResumoDeEvento } from '@portal/db';
import Link from 'next/link';
import { SeloDaData } from '@/components/SeloDaData';
import { enderecoNaAgenda, quandoAcontece } from '@/lib/agenda';
import { comMaiuscula } from '@/lib/texto';

/** Próximos eventos com o selo da data: na abertura e no bloco de agenda. */
export function ListaDeEventos({ eventos, fuso }: { eventos: ResumoDeEvento[]; fuso: string }) {
  return (
    <ul className="divide-y divide-linha">
      {eventos.map((evento) => (
        <li key={evento.id} className="group relative flex gap-4 py-4 last:pb-0">
          <SeloDaData data={evento.inicio} fuso={fuso} />
          <div className="min-w-0">
            {evento.tipo ? <p className="rotulo text-primaria-forte">{evento.tipo}</p> : null}
            <h3 className="mt-1 leading-snug font-semibold">
              <Link href={enderecoNaAgenda(evento.inicio, fuso)} className="link-esticado decoration-1 underline-offset-4 group-hover:underline">
                {evento.titulo}
              </Link>
            </h3>
            <p className="mt-1 text-sm text-tinta-suave">
              <time dateTime={evento.inicio.toISOString()}>{comMaiuscula(quandoAcontece(evento.inicio, evento.fim, fuso))}</time>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
