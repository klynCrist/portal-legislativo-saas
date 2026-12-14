import { FundoDaFaixa } from './FundoDaFaixa';
import type { PropsDoComponente } from './tipos';

/**
 * Faixa de ponta a ponta com os números da Câmara: o número grande, o que ele conta e, se
 * houver, a referência ("em 2026"). Quebra a sequência de blocos brancos (na cor da Câmara
 * com os arcos do plenário, ou no claro das faixas). O número conta do zero quando aparece
 * na tela (`data-contar`, em AnimacoesDaPagina); sem JavaScript ou com movimento reduzido,
 * já aparece o valor. Sem número válido, nada.
 */
export function Numeros({ id, props, classe }: PropsDoComponente<'Numeros'>) {
  if (props.itens.length === 0) return null;
  const naCor = props.fundo === 'cor';
  const lista = (
    <ul className={`flex flex-wrap gap-x-10 gap-y-12 ${props.titulo ? 'mt-10 sm:mt-12' : ''}`}>
      {props.itens.map((item, indice) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: a lista vem do construtor, e o mesmo número pode aparecer duas vezes.
          key={`${item.numero}-${indice}`}
          className={`grow basis-[12rem] border-l-2 pl-5 ${naCor ? 'border-current/30' : 'border-destaque'}`}
        >
          <p className={`text-5xl leading-none font-extrabold tracking-[-0.035em] tabular-nums sm:text-6xl ${naCor ? '' : 'text-primaria-forte'}`}>
            <span className="contador" data-contar={item.numero}>
              <span>{item.numero}</span>
              <span data-contagem="" aria-hidden="true" />
            </span>
          </p>
          <p className="mt-4 text-lg leading-snug font-semibold">{item.rotulo}</p>
          {item.descricao ? <p className={`mt-1 text-sm ${naCor ? '' : 'text-tinta-fraca'}`}>{item.descricao}</p> : null}
        </li>
      ))}
    </ul>
  );

  const faixa = `sangria relative isolate ${naCor ? 'sobre-primaria text-primaria-texto' : 'a11y-hc-fundo bg-papel text-tinta'} ${classe}`;
  const conteudo = (
    <>
      {naCor ? <FundoDaFaixa fundo="padrao" className="inset-0" /> : null}
      <div className="container-portal py-16 sm:py-20">
        {props.titulo ? (
          <h2 id={`titulo-${id}`} className="font-serif text-3xl font-semibold tracking-[-0.015em] sm:text-4xl">
            {props.titulo}
          </h2>
        ) : null}
        {lista}
      </div>
    </>
  );

  // Sem título, não é uma região com nome: só a faixa com os números.
  return props.titulo ? (
    <section aria-labelledby={`titulo-${id}`} className={faixa}>
      {conteudo}
    </section>
  ) : (
    <div className={faixa}>{conteudo}</div>
  );
}
