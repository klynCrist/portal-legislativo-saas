import { listarNoticiasPublicadas } from '@portal/db';
import { BotoesDoCarrossel } from './noticias/BotoesDoCarrossel';
import { NoticiasEmCarrossel } from './noticias/NoticiasEmCarrossel';
import { NoticiasEmGrade } from './noticias/NoticiasEmGrade';
import { NoticiasEmLista } from './noticias/NoticiasEmLista';
import { TituloDaSecao } from './TituloDaSecao';
import type { PropsDoComponente } from './tipos';

/**
 * As notícias mais recentes, no desenho que o órgão escolheu: grade mista (bento, a
 * principal maior), lista vertical ou carrossel horizontal. Sem notícia, nada.
 */
export async function UltimasNoticias({ orgao, id, props, classe }: PropsDoComponente<'UltimasNoticias'>) {
  const { itens: noticias } = await listarNoticiasPublicadas(orgao.id, 1, props.quantidade);
  if (noticias.length === 0) return null;
  const idDaLista = `lista-${id}`;

  return (
    <section aria-labelledby={`titulo-${id}`} className={classe}>
      <TituloDaSecao
        id={`titulo-${id}`}
        titulo={props.titulo}
        href="/noticias"
        rotulo="Todas as notícias"
        acoes={props.layout === 'carrossel' ? <BotoesDoCarrossel alvo={idDaLista} rotulo="notícias" /> : null}
      />
      {props.layout === 'lista' ? (
        <NoticiasEmLista noticias={noticias} uf={orgao.uf} />
      ) : props.layout === 'carrossel' ? (
        <NoticiasEmCarrossel noticias={noticias} uf={orgao.uf} idDaLista={idDaLista} />
      ) : (
        <NoticiasEmGrade noticias={noticias} uf={orgao.uf} />
      )}
    </section>
  );
}
