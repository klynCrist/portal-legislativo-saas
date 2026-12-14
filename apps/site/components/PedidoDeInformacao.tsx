import Link from 'next/link';
import { Icone } from './Icone';

/** Transparência passiva (LAI, art. 10): o que não está publicado, o cidadão pede pelo e-SIC. */
export function PedidoDeInformacao() {
  return (
    <section aria-labelledby="pedido-de-informacao" className="cartao mt-14 flex flex-wrap items-center justify-between gap-6 p-6 sm:p-7">
      <div className="min-w-0 grow basis-80">
        <h2 id="pedido-de-informacao" className="font-serif text-2xl font-semibold tracking-[-0.01em] text-tinta">
          Não encontrou o que procurava?
        </h2>
        <p className="mt-2 text-tinta-suave">
          Peça a informação pelo e-SIC. Qualquer pessoa pode pedir, sem dizer por quê, e a Câmara responde em até 20 dias.
        </p>
      </div>
      <Link href="/e-sic" className="botao botao-primario">
        <Icone nome="documento" className="size-4" />
        Fazer um pedido de informação
      </Link>
    </section>
  );
}
