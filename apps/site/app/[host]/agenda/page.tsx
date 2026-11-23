import { listarEventosEntre, type ResumoDeEvento } from '@portal/db';
import type { Metadata } from 'next';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { CalendarioDoMes } from '@/components/CalendarioDoMes';
import { CartaoEvento } from '@/components/CartaoEvento';
import { chaveDoMes, diaPorExtenso, diasDoEvento, intervaloDoMes, lerMes, nomeDoMes } from '@/lib/agenda';
import { fusoDaUf } from '@/lib/datas';
import { exigirOrgao } from '@/lib/orgao';
import { textoDoParametro } from '@/lib/parametros';
import { comMaiuscula } from '@/lib/texto';

export const metadata: Metadata = { title: 'Agenda' };

interface PaginaProps {
  params: Promise<{ host: string }>;
  searchParams: Promise<{ mes?: string | string[]; dia?: string | string[] }>;
}

export default async function Agenda({ params, searchParams }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const fuso = fusoDaUf(orgao.uf);
  const busca = await searchParams;
  const mes = lerMes(textoDoParametro(busca.mes), fuso);
  const { de, ate } = intervaloDoMes(mes, fuso);
  const eventos = await listarEventosEntre(orgao.id, de, ate);

  // Cada evento entra em todos os dias que ocupa dentro do mês (o de vários dias aparece em cada um).
  const prefixoDoMes = `${chaveDoMes(mes)}-`;
  const eventosPorDia = new Map<string, ResumoDeEvento[]>();
  for (const evento of eventos) {
    for (const dia of diasDoEvento(evento.inicio, evento.fim, fuso)) {
      if (dia.startsWith(prefixoDoMes)) eventosPorDia.set(dia, [...(eventosPorDia.get(dia) ?? []), evento]);
    }
  }

  const diaNaUrl = textoDoParametro(busca.dia);
  const diaSelecionado = diaNaUrl && /^\d{4}-\d{2}-\d{2}$/.test(diaNaUrl) && diaNaUrl.startsWith(prefixoDoMes) ? diaNaUrl : null;
  const lista = diaSelecionado ? (eventosPorDia.get(diaSelecionado) ?? []) : eventos;
  const tituloDaLista = diaSelecionado
    ? `Eventos de ${diaPorExtenso(new Date(`${diaSelecionado}T12:00:00Z`), 'UTC')}`
    : `Eventos de ${nomeDoMes(mes)}`;

  return (
    <>
      <CabecalhoDaPagina
        titulo="Agenda"
        descricao={
          <p>
            Sessões, audiências públicas, reuniões de comissões e demais atividades da {orgao.nomeOficial}.
            {orgao.sessoesOrdinarias ? ` Sessões ordinárias: ${orgao.sessoesOrdinarias}.` : null}
          </p>
        }
      />

      {/* Calendário ao lado da lista enquanto couber; com fonte grande ou tela estreita, um embaixo do outro. */}
      <div className="flex flex-wrap items-start gap-8 lg:gap-10">
        <div className="max-w-xl grow basis-88">
          <CalendarioDoMes
            mes={mes}
            fuso={fuso}
            eventosPorDia={new Map([...eventosPorDia].map(([dia, doDia]) => [dia, doDia.length]))}
            diaSelecionado={diaSelecionado}
          />
        </div>

        <section aria-labelledby="titulo-lista" className="min-w-[55%] grow-999 basis-0">
          <h2 id="titulo-lista" className="font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta">
            {comMaiuscula(tituloDaLista)}
          </h2>
          {lista.length === 0 ? (
            <p className="mt-4 text-tinta-suave">{diaSelecionado ? 'Nenhum evento neste dia.' : 'Nenhum evento publicado para este mês.'}</p>
          ) : (
            <ul className="mt-5 space-y-4">
              {lista.map((evento) => (
                <li key={evento.id}>
                  <CartaoEvento evento={evento} fuso={fuso} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
