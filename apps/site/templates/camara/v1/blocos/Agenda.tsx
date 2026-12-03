import { listarProximosEventos } from '@portal/db';
import { chaveDoDia, inicioDoDia } from '@/lib/agenda';
import { fusoDaUf } from '@/lib/datas';
import { ListaDeEventos } from './ListaDeEventos';
import { TituloDaSecao } from './TituloDaSecao';
import type { PropsDoComponente } from './tipos';

/** Os próximos eventos; sem eventos, o horário das sessões ordinárias (se houver) ou nada. */
export async function Agenda({ orgao, id, props, classe }: PropsDoComponente<'Agenda'>) {
  const fuso = fusoDaUf(orgao.uf);
  const eventos = await listarProximosEventos(orgao.id, inicioDoDia(chaveDoDia(new Date(), fuso), fuso), props.quantidade);
  if (eventos.length === 0 && !orgao.sessoesOrdinarias) return null;

  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <TituloDaSecao id={`titulo-${id}`} titulo={props.titulo} href="/agenda" rotulo="Agenda completa" />
      <div className="cartao mt-6 max-w-3xl px-6 pb-6 sm:px-7">
        {eventos.length > 0 ? (
          <ListaDeEventos eventos={eventos} fuso={fuso} />
        ) : (
          <p className="pt-6 text-tinta-suave">Sessões ordinárias: {orgao.sessoesOrdinarias}</p>
        )}
      </div>
    </section>
  );
}
