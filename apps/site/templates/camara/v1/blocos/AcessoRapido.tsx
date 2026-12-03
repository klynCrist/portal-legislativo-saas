import { ListaDeAcessos } from '@/components/ListaDeAcessos';
import { TituloDaSecao } from './TituloDaSecao';
import type { PropsDoComponente } from './tipos';

export function AcessoRapido({ id, props, classe }: PropsDoComponente<'AcessoRapido'>) {
  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <TituloDaSecao id={`titulo-${id}`} titulo={props.titulo} />
      <div className="mt-6">
        <ListaDeAcessos itens={props.itens} />
      </div>
    </section>
  );
}
