import { lerTextoRico } from '@portal/ui/texto-rico';
import { TextoRico } from '@/components/TextoRico';
import type { PropsDoComponente } from './tipos';

const CORPO = 'max-w-[46rem] text-lg leading-relaxed text-tinta-suave';

/** Título (opcional) e o texto rico do bloco. Sem texto, nada. */
export function Texto({ id, props, classe }: PropsDoComponente<'Texto'>) {
  const blocos = lerTextoRico(props.texto);
  if (blocos.length === 0) return null;

  // Sem título, não é uma região com nome: só o texto (os subtítulos dele começam no h2).
  if (!props.titulo) return <TextoRico blocos={blocos} className={`${CORPO} ${classe}`} />;
  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <h2 id={`titulo-${id}`} className="font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta sm:text-3xl">
        {props.titulo}
      </h2>
      <TextoRico blocos={blocos} nivel={3} className={`mt-5 ${CORPO}`} />
    </section>
  );
}
