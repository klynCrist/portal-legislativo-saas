/**
 * Calendário da agenda, sem banco: em que dia um evento cai (no fuso do órgão),
 * grade do mês e horários no padrão "9h30". As datas vêm do banco como instantes
 * (UTC); agrupar por dia em UTC jogaria a sessão das 21h em Cuiabá para o dia seguinte.
 */
import { comOrdinalNoDiaPrimeiro } from './datas';

export interface MesDoAno {
  ano: number;
  /** 1 a 12 */
  mes: number;
}

export interface DiaDaGrade {
  /** AAAA-MM-DD */
  chave: string;
  dia: number;
  /** `false` nos dias das semanas vizinhas que completam a grade. */
  doMes: boolean;
}

export const DIAS_DA_SEMANA = [
  { curto: 'Dom', nome: 'domingo' },
  { curto: 'Seg', nome: 'segunda-feira' },
  { curto: 'Ter', nome: 'terça-feira' },
  { curto: 'Qua', nome: 'quarta-feira' },
  { curto: 'Qui', nome: 'quinta-feira' },
  { curto: 'Sex', nome: 'sexta-feira' },
  { curto: 'Sáb', nome: 'sábado' },
] as const;

const UM_DIA = 24 * 60 * 60 * 1000;

function doisDigitos(numero: number): string {
  return String(numero).padStart(2, '0');
}

/** Data → "AAAA-MM-DD" no fuso do órgão. */
export function chaveDoDia(data: Date, fuso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(data);
}

export function chaveDoMes({ ano, mes }: MesDoAno): string {
  return `${ano}-${doisDigitos(mes)}`;
}

export function mesAtual(fuso: string, agora = new Date()): MesDoAno {
  const [ano, mes] = chaveDoDia(agora, fuso).split('-').map(Number);
  return { ano: ano ?? 2000, mes: mes ?? 1 };
}

/** "AAAA-MM" da URL; fora do formato (ou de 2000 a 2100), o mês atual. */
export function lerMes(valor: string | undefined, fuso: string): MesDoAno {
  const partes = valor ? /^(\d{4})-(\d{2})$/.exec(valor) : null;
  if (partes) {
    const ano = Number(partes[1]);
    const mes = Number(partes[2]);
    if (ano >= 2000 && ano <= 2100 && mes >= 1 && mes <= 12) return { ano, mes };
  }
  return mesAtual(fuso);
}

export function mesAnterior({ ano, mes }: MesDoAno): MesDoAno {
  return mes === 1 ? { ano: ano - 1, mes: 12 } : { ano, mes: mes - 1 };
}

export function proximoMes({ ano, mes }: MesDoAno): MesDoAno {
  return mes === 12 ? { ano: ano + 1, mes: 1 } : { ano, mes: mes + 1 };
}

/** "novembro de 2026" */
export function nomeDoMes({ ano, mes }: MesDoAno): string {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(ano, mes - 1, 1)),
  );
}

/** Diferença do fuso para o UTC naquele dia, no formato "-04:00". */
function deslocamentoDoFuso(data: Date, fuso: string): string {
  const nome = new Intl.DateTimeFormat('en-US', { timeZone: fuso, timeZoneName: 'longOffset' })
    .formatToParts(data)
    .find((parte) => parte.type === 'timeZoneName')?.value;
  return /GMT([+-]\d{2}:\d{2})/.exec(nome ?? '')?.[1] ?? '+00:00';
}

/** Meia-noite do dia `chave` (AAAA-MM-DD) no fuso do órgão, como instante. */
export function inicioDoDia(chave: string, fuso: string): Date {
  return new Date(`${chave}T00:00:00${deslocamentoDoFuso(new Date(`${chave}T12:00:00Z`), fuso)}`);
}

/** Intervalo [de, ate) do mês inteiro no fuso do órgão. */
export function intervaloDoMes(mes: MesDoAno, fuso: string): { de: Date; ate: Date } {
  return {
    de: inicioDoDia(`${chaveDoMes(mes)}-01`, fuso),
    ate: inicioDoDia(`${chaveDoMes(proximoMes(mes))}-01`, fuso),
  };
}

/** Dias (AAAA-MM-DD) que o evento ocupa, do início ao fim; no máximo 92, contra cadastro errado. */
export function diasDoEvento(inicio: Date, fim: Date | null, fuso: string): string[] {
  const [ai, mi, di] = chaveDoDia(inicio, fuso).split('-').map(Number);
  const [af, mf, df] = chaveDoDia(fim && fim > inicio ? fim : inicio, fuso).split('-').map(Number);
  // Meio-dia UTC de cada data civil: somar um dia nunca cruza borda de fuso.
  const ultimo = Date.UTC(af ?? 0, (mf ?? 1) - 1, df ?? 1, 12);
  const dias: string[] = [];
  for (let cursor = Date.UTC(ai ?? 0, (mi ?? 1) - 1, di ?? 1, 12); cursor <= ultimo && dias.length < 92; cursor += UM_DIA) {
    dias.push(new Date(cursor).toISOString().slice(0, 10));
  }
  return dias;
}

/** Semanas do mês (de domingo a sábado), com os dias vizinhos que completam a grade. */
export function gradeDoMes({ ano, mes }: MesDoAno): DiaDaGrade[][] {
  const primeiroDiaDaSemana = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
  const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const semanas: DiaDaGrade[][] = [];
  let cursor = Date.UTC(ano, mes - 1, 1 - primeiroDiaDaSemana, 12);

  while (semanas.length < 6) {
    const semana: DiaDaGrade[] = [];
    for (let i = 0; i < 7; i++, cursor += UM_DIA) {
      const data = new Date(cursor);
      semana.push({
        chave: data.toISOString().slice(0, 10),
        dia: data.getUTCDate(),
        doMes: data.getUTCMonth() === mes - 1,
      });
    }
    semanas.push(semana);
    if (semana.some((dia) => dia.doMes && dia.dia === diasNoMes)) break;
  }
  return semanas;
}

/** "9h" ou "9h30", no fuso do órgão (padrão do Manual de Redação da Presidência). */
export function horaCurta(data: Date, fuso: string): string {
  const partes = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: fuso }).formatToParts(
    data,
  );
  const hora = Number(partes.find((parte) => parte.type === 'hour')?.value ?? 0);
  const minuto = partes.find((parte) => parte.type === 'minute')?.value ?? '00';
  return minuto === '00' ? `${hora}h` : `${hora}h${minuto}`;
}

/** "terça-feira, 24 de novembro de 2026" (sem o ano quando `semAno`). */
export function diaPorExtenso(data: Date, fuso: string, semAno = false): string {
  const texto = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: semAno ? undefined : 'numeric',
    timeZone: fuso,
  }).format(data);
  return comOrdinalNoDiaPrimeiro(texto);
}

/** "às 9h", mas "à 1h" (e "das 9h", mas "da 1h"). */
function comArtigo(hora: string, plural: 'às' | 'das'): string {
  const singular = plural === 'às' ? 'à' : 'da';
  return `${/^1h/.test(hora) ? singular : plural} ${hora}`;
}

/**
 * Quando o evento acontece, numa frase: "terça-feira, 24 de novembro de 2026, das 9h
 * às 12h", "..., às 19h" ou, se dura vários dias, "de 30 de novembro a 4 de dezembro de 2026".
 */
export function quandoAcontece(inicio: Date, fim: Date | null, fuso: string): string {
  const temFim = fim !== null && fim > inicio;
  if (temFim && chaveDoDia(inicio, fuso) !== chaveDoDia(fim, fuso)) {
    const dia = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: fuso });
    const ano = new Intl.DateTimeFormat('pt-BR', { year: 'numeric', timeZone: fuso });
    return comOrdinalNoDiaPrimeiro(`de ${dia.format(inicio)} a ${dia.format(fim)} de ${ano.format(fim)}`);
  }
  const horario = temFim
    ? `${comArtigo(horaCurta(inicio, fuso), 'das')} ${comArtigo(horaCurta(fim, fuso), 'às')}`
    : comArtigo(horaCurta(inicio, fuso), 'às');
  return `${diaPorExtenso(inicio, fuso)}, ${horario}`;
}

/** Endereço do dia na agenda: /agenda?mes=AAAA-MM&dia=AAAA-MM-DD */
export function enderecoNaAgenda(data: Date, fuso: string): string {
  const dia = chaveDoDia(data, fuso);
  return `/agenda?mes=${dia.slice(0, 7)}&dia=${dia}`;
}
