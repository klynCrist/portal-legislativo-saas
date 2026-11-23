/**
 * Selo com dia e mês, no fuso do órgão. Só visual (fora do leitor de tela): a data
 * completa sempre aparece no texto ao lado. Em rem, cresce junto com a fonte.
 */
export function SeloDaData({ data, fuso }: { data: Date; fuso: string }) {
  const dia = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', timeZone: fuso }).format(data);
  const mes = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: fuso }).format(data).replace('.', '');

  return (
    <span
      aria-hidden="true"
      className="a11y-hc-fundo flex size-16 shrink-0 flex-col items-center justify-center rounded-xl bg-primaria text-primaria-texto"
    >
      <span className="font-serif text-2xl leading-none font-semibold tabular-nums">{dia}</span>
      <span className="mt-1 text-[0.6875rem] font-bold tracking-[0.1em] uppercase">{mes}</span>
    </span>
  );
}
