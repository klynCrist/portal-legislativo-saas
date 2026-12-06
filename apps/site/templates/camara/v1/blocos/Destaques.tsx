import { imagensPorChave } from '@portal/db';
import Link from 'next/link';
import { Icone } from '@/components/Icone';
import { ImagemDoArquivo } from '@/components/ImagemDoArquivo';
import { TituloDaSecao } from './TituloDaSecao';
import type { PropsDoComponente } from './tipos';

const ZOOM = 'size-full object-cover transition-transform duration-700 ease-mola motion-safe:group-hover:scale-[1.03]';

/**
 * De 1 a 4 cartões com imagem, título e link, lado a lado enquanto couberem (no celular,
 * um embaixo do outro). A imagem tem a descrição que o órgão escreveu (eMAG). Destaque
 * cuja imagem não existe mais sai; sem nenhum, nada.
 */
export async function Destaques({ orgao, id, props, classe }: PropsDoComponente<'Destaques'>) {
  const imagens = await imagensPorChave(
    orgao.id,
    props.itens.map((item) => item.imagem),
  );
  const itens = props.itens.flatMap((item) => {
    const imagem = imagens.get(item.imagem);
    return imagem ? [{ ...item, imagem }] : [];
  });
  if (itens.length === 0) return null;

  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <TituloDaSecao id={`titulo-${id}`} titulo={props.titulo} />
      <ul className="mt-6 flex flex-wrap gap-6">
        {itens.map((item, indice) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: o órgão monta a lista no construtor, e a mesma imagem pode aparecer duas vezes.
            key={`${item.imagem.chave}-${indice}`}
            className={`cartao group relative flex grow basis-64 flex-col overflow-hidden ${item.href ? 'cartao-interativo' : ''}`}
          >
            <div className="aspect-[4/3] overflow-hidden bg-papel">
              <ImagemDoArquivo
                imagem={item.imagem}
                alt={item.descricao}
                sizes="(min-width: 72rem) 18rem, (min-width: 40rem) 50vw, 100vw"
                className={ZOOM}
              />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <h3 className="font-serif text-xl leading-snug font-semibold text-tinta">
                {item.href ? (
                  <Link href={item.href} className="link-esticado decoration-2 underline-offset-4 group-hover:underline">
                    {item.titulo}
                    {/* Link para fora do portal: o eMAG pede que isso fique claro. */}
                    {item.href.startsWith('http') ? (
                      <>
                        <Icone nome="externo" className="ml-1.5 inline size-4 align-baseline text-tinta-fraca" />
                        <span className="sr-only"> (site externo)</span>
                      </>
                    ) : null}
                  </Link>
                ) : (
                  item.titulo
                )}
              </h3>
              {item.texto ? <p className="mt-2 text-tinta-suave">{item.texto}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
