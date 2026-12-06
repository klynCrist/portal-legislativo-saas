import { buscaDoMapa, enderecosDoMapa } from '@portal/blocos';
import { Icone } from '@/components/Icone';
import { MapaDoGoogle } from './MapaDoGoogle';
import { TituloDaSecao } from './TituloDaSecao';
import type { PropsDoComponente } from './tipos';

/**
 * A Câmara no Google Maps, carregado só depois do clique (`MapaDoGoogle`), com o endereço
 * e os links para a rota e o mapa no Google. O mapa procura as coordenadas do bloco (se
 * houver) ou o endereço: o do bloco ou, vazio, o dos dados do órgão. Sem nenhum, nada.
 */
export function Mapa({ orgao, id, props, classe }: PropsDoComponente<'Mapa'>) {
  const endereco = props.endereco || orgao.endereco || '';
  const busca = buscaDoMapa(props.coordenadas, endereco);
  if (!busca) return null;
  const { moldura, abrir, rota } = enderecosDoMapa(busca, process.env.GOOGLE_MAPS_EMBED_KEY);

  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <TituloDaSecao id={`titulo-${id}`} titulo={props.titulo} />
      <div className="mt-6 flex flex-wrap items-start gap-x-10 gap-y-6">
        <div className="grow-[2] basis-[28rem]">
          <MapaDoGoogle moldura={moldura} titulo={`Mapa com a localização da ${orgao.nomeOficial}`} />
        </div>
        <div className="grow basis-64">
          {endereco ? (
            <p className="flex items-start gap-2.5 text-lg text-tinta">
              <Icone nome="local" className="mt-1 size-5 text-primaria-forte" />
              <span>{endereco}</span>
            </p>
          ) : null}
          <ul className="mt-5 space-y-3">
            <li>
              <a href={rota} className="link font-semibold">
                Traçar a rota até a Câmara
                <Icone nome="externo" className="ml-1 inline size-4 align-baseline" />
                <span className="sr-only"> (Google Maps, site externo)</span>
              </a>
            </li>
            <li>
              <a href={abrir} className="link">
                Abrir no Google Maps
                <Icone nome="externo" className="ml-1 inline size-4 align-baseline" />
                <span className="sr-only"> (site externo)</span>
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
