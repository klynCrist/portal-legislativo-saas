import type { ItemDoMenu } from '@portal/db/menu';
import { describe, expect, it } from 'vitest';
import { atualizar, incluir, localizar, mover, moverPara, novoId, remover } from './operacoes';

const MENU: ItemDoMenu[] = [
  { id: 'inicio', tipo: 'pagina', href: '/' },
  {
    id: 'g',
    tipo: 'grupo',
    rotulo: 'A Câmara',
    itens: [
      { id: 'sobre', tipo: 'pagina', href: '/sobre' },
      { id: 'historia', tipo: 'propria', paginaId: 'p1' },
    ],
  },
  { id: 'noticias', tipo: 'pagina', href: '/noticias' },
  { id: 'h', tipo: 'grupo', rotulo: 'Atendimento', itens: [{ id: 'ouvidoria', tipo: 'pagina', href: '/ouvidoria' }] },
];

const ids = (itens: ItemDoMenu[]) => itens.map((item) => (item.tipo === 'grupo' ? `${item.id}[${item.itens.map((link) => link.id).join(',')}]` : item.id));

describe('editor do menu (Fase 8b)', () => {
  it('acha o item no topo ou dentro do grupo', () => {
    expect(localizar(MENU, 'noticias')).toEqual({ grupo: null, indice: 2, total: 4 });
    expect(localizar(MENU, 'historia')).toMatchObject({ grupo: { id: 'g' }, indice: 1, total: 2 });
    expect(localizar(MENU, 'nao-existe')).toBeNull();
  });

  it('sobe e desce dentro de onde está; na ponta, nada muda', () => {
    expect(ids(mover(MENU, 'noticias', -1))).toEqual(['inicio', 'noticias', 'g[sobre,historia]', 'h[ouvidoria]']);
    expect(ids(mover(MENU, 'historia', -1))).toEqual(['inicio', 'g[historia,sobre]', 'noticias', 'h[ouvidoria]']);
    expect(ids(mover(MENU, 'inicio', -1))).toEqual(ids(MENU));
    expect(ids(mover(MENU, 'historia', 1))).toEqual(ids(MENU));
  });

  it('leva o link para o topo ou para outro grupo; grupo não entra em grupo', () => {
    expect(ids(moverPara(MENU, 'historia', { tipo: 'topo' }))).toEqual(['inicio', 'g[sobre]', 'noticias', 'h[ouvidoria]', 'historia']);
    expect(ids(moverPara(MENU, 'noticias', { tipo: 'grupo', id: 'h' }))).toEqual(['inicio', 'g[sobre,historia]', 'h[ouvidoria,noticias]']);
    expect(ids(moverPara(MENU, 'g', { tipo: 'grupo', id: 'h' }))).toEqual(ids(MENU));
    expect(ids(moverPara(MENU, 'sobre', { tipo: 'grupo', id: 'g' }))).toEqual(ids(MENU));
  });

  it('inclui no fim do destino e remove (o grupo sai com os links)', () => {
    const novo: ItemDoMenu = { id: 'x', tipo: 'externo', url: 'https://www.exemplo.gov.br', rotulo: 'Prefeitura' };
    expect(ids(incluir(MENU, novo, { tipo: 'grupo', id: 'g' }))).toEqual(['inicio', 'g[sobre,historia,x]', 'noticias', 'h[ouvidoria]']);
    expect(ids(incluir(MENU, novo, { tipo: 'topo' })).at(-1)).toBe('x');
    expect(ids(remover(MENU, 'g'))).toEqual(['inicio', 'noticias', 'h[ouvidoria]']);
    expect(ids(remover(MENU, 'sobre'))).toEqual(['inicio', 'g[historia]', 'noticias', 'h[ouvidoria]']);
  });

  it('muda o texto de qualquer item e o endereço só do link externo', () => {
    const comLink = incluir(MENU, { id: 'x', tipo: 'externo', url: 'https://a.gov.br', rotulo: 'A' }, { tipo: 'topo' });
    const mudado = atualizar(atualizar(comLink, 'historia', { rotulo: 'Nossa história' }), 'x', { url: 'https://b.gov.br' });
    expect(localizar(mudado, 'historia')?.grupo?.itens[1]).toMatchObject({ rotulo: 'Nossa história' });
    expect(mudado.at(-1)).toMatchObject({ url: 'https://b.gov.br', rotulo: 'A' });
    expect(atualizar(MENU, 'noticias', { url: 'https://c.gov.br' })[2]).toEqual(MENU[2]);
    expect(MENU[1]).toMatchObject({ itens: [{ id: 'sobre' }, { id: 'historia' }] });
  });

  it('gera identificadores que o banco aceita', () => {
    const id = novoId();
    expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
    expect(novoId()).not.toBe(id);
  });
});
