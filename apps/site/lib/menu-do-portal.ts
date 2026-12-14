import { paginasPropriasNoAr } from '@portal/db';
import { type ItemPronto, menuPadrao, montarMenu, paginasPropriasDoMenu, paginasProntas } from '@portal/db/menu';
import { cache } from 'react';
import type { OrgaoDaVitrine } from './orgao';

/**
 * O menu do cabeçalho do órgão (Fase 8b), pronto para desenhar: o que ele montou no painel
 * ou o padrão do template. Página própria fora do ar fica de fora. Uma consulta por
 * requisição (o layout e o mapa do site usam o mesmo).
 */
export const menuDaVitrine = cache(async (orgao: OrgaoDaVitrine): Promise<ItemPronto[]> => {
  const menu = orgao.menu ?? menuPadrao(orgao.template, orgao.templateVersao);
  const ids = paginasPropriasDoMenu(menu);
  const noAr = await paginasPropriasNoAr(orgao.id, ids);
  return montarMenu(
    menu,
    paginasProntas(orgao.template, orgao.templateVersao),
    new Map(noAr.map((pagina) => [pagina.id, { slug: pagina.slug, titulo: pagina.titulo }])),
  );
});
