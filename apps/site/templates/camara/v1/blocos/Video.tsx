import { enderecosDoVideo, idDoYoutube } from '@portal/blocos';
import { imagensPorChave } from '@portal/db';
import { ImagemDoArquivo } from '@/components/ImagemDoArquivo';
import { PlayerDoVideo } from './PlayerDoVideo';
import { TituloDaSecao } from './TituloDaSecao';
import type { PropsDoComponente } from './tipos';

/** Vídeo do YouTube, carregado só depois do clique (`PlayerDoVideo`). Endereço inválido: nada. */
export async function Video({ orgao, id, props, classe }: PropsDoComponente<'Video'>) {
  const codigo = idDoYoutube(props.url);
  if (!codigo) return null;
  const capa = props.capa ? ((await imagensPorChave(orgao.id, [props.capa])).get(props.capa) ?? null) : null;
  const { moldura, assistir } = enderecosDoVideo(codigo);

  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <TituloDaSecao id={`titulo-${id}`} titulo={props.titulo} />
      {props.texto ? <p className="mt-3 max-w-[46rem] text-lg text-tinta-suave">{props.texto}</p> : null}
      <div className="mt-6 max-w-4xl">
        <PlayerDoVideo
          titulo={props.titulo}
          moldura={moldura}
          assistir={assistir}
          capa={
            capa ? (
              <ImagemDoArquivo
                imagem={capa}
                alt={props.descricaoDaCapa}
                sizes="(min-width: 64rem) 56rem, 100vw"
                className="absolute inset-0 size-full object-cover"
              />
            ) : null
          }
        />
      </div>
    </section>
  );
}
