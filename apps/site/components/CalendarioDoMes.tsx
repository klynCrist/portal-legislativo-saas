import Link from 'next/link';
import { chaveDoDia, chaveDoMes, DIAS_DA_SEMANA, gradeDoMes, type MesDoAno, mesAnterior, nomeDoMes, proximoMes } from '@/lib/agenda';
import { comOrdinalNoDiaPrimeiro } from '@/lib/datas';
import { comMaiuscula } from '@/lib/texto';
import { Icone } from './Icone';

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
  'inline-flex min-h-10 items-center gap-1 rounded-xl px-2.5 text-sm font-semibold text-primaria-forte decoration-1 underline-offset-4 transition-colors hover:bg-papel hover:underline';

/** Círculo do dia: em rem, cresce com a fonte (até a largura da coluna). */
const DIA = 'relative mx-auto flex aspect-square w-full max-w-11 items-center justify-center rounded-full text-sm tabular-nums';

/**
 * Calendário do mês em tabela (o leitor de tela anuncia o dia da semana de cada
 * coluna). Só links: funciona sem JavaScript. Dias com evento abrem a lista do dia.
 */
export function CalendarioDoMes({ mes, fuso, eventosPorDia, diaSelecionado }: CalendarioDoMesProps) {
  const hoje = chaveDoDia(new Date(), fuso);
  const anterior = mesAnterior(mes);
  const proximo = proximoMes(mes);

  return (
    <div className="cartao p-5 sm:p-6">
      <nav aria-label="Meses da agenda" className="-mx-1.5 flex flex-wrap items-center justify-between gap-2">
        <Link href={enderecoDoMes(anterior)} className={NAVEGACAO}>
          <Icone nome="chevron-esquerda" className="size-4" />
          {comMaiuscula(nomeDoMes(anterior))}
        </Link>
        <Link href={enderecoDoMes(proximo)} className={NAVEGACAO}>
          {comMaiuscula(nomeDoMes(proximo))}
          <Icone nome="chevron-direita" className="size-4" />
        </Link>
      </nav>

      <table className="mt-4 w-full table-fixed border-collapse text-center">
        <caption className="pb-4 font-serif text-xl font-semibold text-tinta">{comMaiuscula(nomeDoMes(mes))}</caption>
        <thead>
          <tr>
            {DIAS_DA_SEMANA.map((dia) => (
              <th key={dia.curto} scope="col" className="pb-2 text-xs font-bold tracking-[0.06em] text-tinta-fraca uppercase">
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

                if (quantidade === 0) {
                  return (
                    <td key={dia.chave} className="p-0.5">
                      <span
                        aria-current={ehHoje ? 'date' : undefined}
                        className={`${DIA} ${ehHoje ? 'font-bold text-tinta ring-1 ring-linha-forte ring-inset' : 'text-tinta-suave'}`}
                      >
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
                    {/* O ponto embaixo do número marca o dia com evento (além do negrito e do link). */}
                    <Link
                      href={enderecoDoMes(mes, dia.chave)}
                      aria-label={descricao}
                      aria-current={ehHoje ? 'date' : undefined}
                      className={`${DIA} font-bold transition-colors after:absolute after:bottom-[16%] after:size-1 after:rounded-full after:bg-current ${
                        selecionado ? 'a11y-hc-fundo bg-primaria text-primaria-texto' : 'text-primaria-forte hover:bg-papel'
                      } ${ehHoje && !selecionado ? 'ring-1 ring-linha-forte ring-inset' : ''}`}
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

      <p className="mt-4 text-sm text-tinta-fraca">Os dias marcados com um ponto têm eventos: escolha um para ver só os eventos dele.</p>
      {diaSelecionado ? (
        <p className="mt-3 text-sm">
          <Link href={enderecoDoMes(mes)} className="link font-semibold">
            Ver todos os eventos de {nomeDoMes(mes)}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
