import Link from 'next/link';
import { chaveDoDia, chaveDoMes, DIAS_DA_SEMANA, gradeDoMes, type MesDoAno, mesAnterior, nomeDoMes, proximoMes } from '@/lib/agenda';
import { comOrdinalNoDiaPrimeiro } from '@/lib/datas';
import { comMaiuscula } from '@/lib/texto';

interface CalendarioDoMesProps {
  mes: MesDoAno;
  fuso: string;
  /** Quantos eventos há em cada dia do mês (chave AAAA-MM-DD). */
  eventosPorDia: Map<string, number>;
  diaSelecionado: string | null;
}

const DIA_E_MES = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' });

function enderecoDoMes(mes: MesDoAno, dia?: string): string {
  return `/agenda?mes=${chaveDoMes(mes)}${dia ? `&dia=${dia}` : ''}`;
}

const NAVEGACAO =
  'inline-flex min-h-10 items-center rounded px-2 font-medium text-primaria-forte underline hover:no-underline focus:outline-2 focus:outline-offset-2';

/**
 * Calendário do mês em tabela (o leitor de tela anuncia o dia da semana de cada
 * coluna). Só links: funciona sem JavaScript. Dias com evento abrem a lista do dia.
 */
export function CalendarioDoMes({ mes, fuso, eventosPorDia, diaSelecionado }: CalendarioDoMesProps) {
  const hoje = chaveDoDia(new Date(), fuso);
  const anterior = mesAnterior(mes);
  const proximo = proximoMes(mes);

  return (
    <div className="rounded-lg border border-gray-300 p-4">
      <nav aria-label="Meses da agenda" className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link href={enderecoDoMes(anterior)} className={NAVEGACAO}>
          <span aria-hidden="true">←&nbsp;</span>
          {comMaiuscula(nomeDoMes(anterior))}
        </Link>
        <Link href={enderecoDoMes(proximo)} className={NAVEGACAO}>
          {comMaiuscula(nomeDoMes(proximo))}
          <span aria-hidden="true">&nbsp;→</span>
        </Link>
      </nav>

      <table className="mt-3 w-full table-fixed border-collapse text-center">
        <caption className="pb-2 text-lg font-semibold">{comMaiuscula(nomeDoMes(mes))}</caption>
        <thead>
          <tr>
            {DIAS_DA_SEMANA.map((dia) => (
              <th key={dia.curto} scope="col" className="pb-1 text-xs font-semibold uppercase text-gray-700">
                <abbr title={dia.nome} className="no-underline">
                  {dia.curto}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {gradeDoMes(mes).map((semana) => (
            <tr key={semana[0]?.chave}>
              {semana.map((dia) => {
                if (!dia.doMes) return <td key={dia.chave} />;
                const quantidade = eventosPorDia.get(dia.chave) ?? 0;
                const ehHoje = dia.chave === hoje;
                const selecionado = dia.chave === diaSelecionado;
                const base = 'flex min-h-10 items-center justify-center rounded text-sm';

                if (quantidade === 0) {
                  return (
                    <td key={dia.chave} className="p-0.5">
                      <span aria-current={ehHoje ? 'date' : undefined} className={`${base} text-gray-800 ${ehHoje ? 'ring-2 ring-inset ring-gray-500' : ''}`}>
                        {dia.dia}
                        {ehHoje ? <span className="sr-only"> (hoje)</span> : null}
                      </span>
                    </td>
                  );
                }

                const descricao = `${comOrdinalNoDiaPrimeiro(DIA_E_MES.format(new Date(`${dia.chave}T12:00:00Z`)))}${ehHoje ? ', hoje' : ''}: ${quantidade} ${
                  quantidade === 1 ? 'evento' : 'eventos'
                }${selecionado ? ' (selecionado)' : ''}`;
                return (
                  <td key={dia.chave} className="p-0.5">
                    <Link
                      href={enderecoDoMes(mes, dia.chave)}
                      aria-label={descricao}
                      aria-current={ehHoje ? 'date' : undefined}
                      className={`${base} font-bold focus:outline-2 focus:outline-offset-2 ${
                        selecionado
                          ? 'a11y-hc-fundo bg-primaria text-primaria-texto'
                          : 'border-2 border-primaria-forte text-primaria-forte underline hover:no-underline'
                      } ${ehHoje && !selecionado ? 'ring-2 ring-inset ring-gray-500' : ''}`}
                    >
                      {dia.dia}
                    </Link>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-3 text-sm text-gray-700">Os dias sublinhados têm eventos: escolha um para ver só os eventos dele.</p>
      {diaSelecionado ? (
        <p className="mt-2 text-sm">
          <Link href={enderecoDoMes(mes)} className="font-medium text-primaria-forte underline">
            Ver todos os eventos de {nomeDoMes(mes)}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
