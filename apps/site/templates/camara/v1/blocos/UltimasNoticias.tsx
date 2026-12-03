import { listarNoticiasPublicadas } from '@portal/db';
import { CartaoNoticia } from '@/components/CartaoNoticia';
import { TituloDaSecao } from './TituloDaSecao';
import type { PropsDoComponente } from './tipos';

/** A notícia mais recente em destaque; as outras numa coluna ao lado (embaixo, se não couber). Sem notícia, nada. */
export async function UltimasNoticias({ orgao, id, props, classe }: PropsDoComponente<'UltimasNoticias'>) {
  const { itens: noticias } = await listarNoticiasPublicadas(orgao.id, 1, props.quantidade);
  const [principal, ...outras] = noticias;
  if (!principal) return null;

  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <TituloDaSecao id={`titulo-${id}`} titulo={props.titulo} href="/noticias" rotulo="Todas as notícias" />
      <div className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
        <div className="grow-[3] basis-[28rem]">
          <CartaoNoticia noticia={principal} uf={orgao.uf} nivel={3} variante="destaque" />
        </div>
        {outras.length > 0 ? (
          <ul className="grow-[2] basis-72 divide-y divide-linha">
            {outras.map((noticia) => (
              <li key={noticia.slug}>
                <CartaoNoticia noticia={noticia} uf={orgao.uf} nivel={3} variante="compacta" />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
