/**
 * Fuso horário do órgão, compartilhado entre a vitrine (agenda, datas das notícias)
 * e o painel (agendar publicação). Sem horário de verão no Brasil desde 2019.
 */
const FUSOS: Record<string, string> = {
  AC: 'America/Rio_Branco',
  AM: 'America/Manaus',
  RR: 'America/Boa_Vista',
  RO: 'America/Porto_Velho',
  MT: 'America/Cuiaba',
  MS: 'America/Campo_Grande',
};

/** Fuso da UF; o resto do país usa o de Brasília. */
export function fusoDaUf(uf: string): string {
  return FUSOS[uf.toUpperCase()] ?? 'America/Sao_Paulo';
}

/** Diferença do fuso para o UTC naquela data, no formato "-04:00". */
export function deslocamentoDoFuso(data: Date, fuso: string): string {
  const nome = new Intl.DateTimeFormat('en-US', { timeZone: fuso, timeZoneName: 'longOffset' })
    .formatToParts(data)
    .find((parte) => parte.type === 'timeZoneName')?.value;
  return /GMT([+-]\d{2}:\d{2})/.exec(nome ?? '')?.[1] ?? '+00:00';
}

/**
 * Instante de uma data e hora "de parede" no fuso do órgão, como vem de um
 * `<input type="datetime-local">` ("2026-11-21T14:30"). `null` se o texto não servir.
 */
export function instanteNoFuso(dataHora: string, fuso: string): Date | null {
  const partes = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(dataHora);
  if (!partes) return null;
  const meioDia = new Date(`${partes[1]}T12:00:00Z`);
  if (Number.isNaN(meioDia.getTime())) return null;
  const instante = new Date(`${partes[1]}T${partes[2]}:00${deslocamentoDoFuso(meioDia, fuso)}`);
  return Number.isNaN(instante.getTime()) ? null : instante;
}

/** O contrário de `instanteNoFuso`: "2026-11-21T14:30" para preencher um `datetime-local`. */
export function dataHoraNoFuso(data: Date, fuso: string): string {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: fuso,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(data)
      .map((parte) => [parte.type, parte.value]),
  );
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`;
}

/** Meia-noite, no fuso do órgão, do dia de `data`: o começo de "hoje" para a agenda. */
export function inicioDoDiaNoFuso(data: Date, fuso: string): Date {
  return instanteNoFuso(`${dataHoraNoFuso(data, fuso).slice(0, 10)}T00:00`, fuso) ?? data;
}

/**
 * Data civil (sem hora) de um `<input type="date">` ("2026-11-21"), à meia-noite UTC,
 * que é como o Prisma grava as colunas `@db.Date`. `null` se não for uma data real.
 */
export function dataCivilDoCampo(texto: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null;
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto ? data : null;
}

/** O contrário de `dataCivilDoCampo`: "2026-11-21" para preencher um `<input type="date">`. */
export function campoDaDataCivil(data: Date): string {
  return data.toISOString().slice(0, 10);
}

/** Data civil (meia-noite UTC) do dia de `instante` no fuso do órgão: o "hoje" dos prazos. */
export function diaNoFuso(instante: Date, fuso: string): Date {
  return new Date(`${dataHoraNoFuso(instante, fuso).slice(0, 10)}T00:00:00Z`);
}

/** Dias corridos de `hoje` até `prazo` (datas civis): zero no próprio dia, negativo depois. */
export function diasAte(prazo: Date, hoje: Date): number {
  return Math.round((prazo.getTime() - hoje.getTime()) / 86_400_000);
}
