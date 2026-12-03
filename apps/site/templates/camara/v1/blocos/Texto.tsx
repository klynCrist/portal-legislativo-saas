import { paragrafos } from '@/lib/texto';
import type { PropsDoComponente } from './tipos';

const PARAGRAFOS = 'max-w-[46rem] space-y-4 text-lg leading-relaxed text-tinta-suave';

/** Título (opcional) e parágrafos de texto simples. Sem texto, nada. */
export function Texto({ id, props, classe }: PropsDoComponente<'Texto'>) {
  const trechos = paragrafos(props.texto).map((trecho, indice) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: parágrafos de um texto: dois iguais seriam a mesma chave.
    <p key={indice}>{trecho}</p>
  ));
  if (trechos.length === 0) return null;

  // Sem título, não é uma região com nome: só os parágrafos.
  if (!props.titulo) return <div className={`${PARAGRAFOS} ${classe}`}>{trechos}</div>;
  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <h2 id={`titulo-${id}`} className="font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta sm:text-3xl">
        {props.titulo}
      </h2>
      <div className={`mt-5 ${PARAGRAFOS}`}>{trechos}</div>
    </section>
  );
}
