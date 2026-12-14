import { describe, expect, it } from 'vitest';
import {
  LIMITES_DO_MENU,
  type LinkDoMenu,
  lerMenu,
  type MenuDoPortal,
  menuPadrao,
  montarMenu,
  paginasPropriasDoMenu,
  paginasProntas,
  problemasDoMenu,
} from './menu';

const PRONTAS = paginasProntas('camara', 1);
const contexto = (proprias: string[] = []) => ({ paginasProntas: PRONTAS, paginasProprias: new Set(proprias) });
const link = (id: string, href = '/noticias'): LinkDoMenu => ({ id, tipo: 'pagina', href });

describe('menu do portal (Fase 8b)', () => {
  it('o menu padrão passa na conferência e tem grupos', () => {
    const padrao = menuPadrao('camara', 1);
    expect(problemasDoMenu(padrao, contexto())).toEqual([]);
    expect(padrao.itens.filter((item) => item.tipo === 'grupo').map((grupo) => grupo.rotulo)).toEqual(['A Câmara', 'Atendimento']);
  });

  it('as páginas prontas incluem as seções da transparência', () => {
    expect(PRONTAS.map((pagina) => pagina.href)).toContain('/transparencia/licitacoes-e-contratos');
    expect(new Set(PRONTAS.map((pagina) => pagina.href)).size).toBe(PRONTAS.length);
  });

  it('recusa menu vazio, topo cheio demais, grupo vazio e grupo dentro de grupo', () => {
    expect(problemasDoMenu({ itens: [] }, contexto())).toContainEqual(expect.stringMatching(/pelo menos um item/));
    const cheio = { itens: Array.from({ length: LIMITES_DO_MENU.itensNoTopo + 1 }, (_, n) => link(`l-${n}`)) };
    expect(problemasDoMenu(cheio, contexto())).toContainEqual(expect.stringMatching(/até 10 itens/));
    expect(problemasDoMenu({ itens: [{ id: 'g', tipo: 'grupo', rotulo: 'Vazio', itens: [] }] }, contexto())).toContainEqual(
      expect.stringMatching(/pelo menos um link/),
    );
    const aninhado = { itens: [{ id: 'g', tipo: 'grupo', rotulo: 'Fora', itens: [{ id: 'h', tipo: 'grupo', rotulo: 'Dentro', itens: [link('x')] }] }] };
    expect(problemasDoMenu(aninhado, contexto())).toContainEqual(expect.stringMatching(/grupo dentro de grupo/));
  });

  it('recusa página que não existe, página própria excluída e link externo sem https', () => {
    const menu = {
      itens: [
        { id: 'a', tipo: 'pagina', href: '/nao-existe' },
        { id: 'b', tipo: 'propria', paginaId: 'pagina-apagada' },
        { id: 'c', tipo: 'externo', url: 'http://exemplo.gov.br', rotulo: 'Prefeitura' },
        { id: 'd', tipo: 'externo', url: 'javascript:alert(1)', rotulo: 'X' },
      ],
    };
    const problemas = problemasDoMenu(menu, contexto());
    expect(problemas).toContainEqual('Item 1: essa página não existe no portal.');
    expect(problemas).toContainEqual('Item 2: a página foi excluída. Remova o item do menu.');
    expect(problemas.filter((problema) => /https:\/\//.test(problema))).toHaveLength(2);
    expect(problemasDoMenu({ itens: [{ id: 'b', tipo: 'propria', paginaId: 'existe' }] }, contexto(['existe']))).toEqual([]);
  });

  it('confere texto e identificadores', () => {
    const menu = {
      itens: [
        { id: 'a', tipo: 'externo', url: 'https://www.exemplo.gov.br', rotulo: '  ' },
        { id: 'a', tipo: 'pagina', href: '/agenda', rotulo: 'x'.repeat(LIMITES_DO_MENU.rotulo + 1) },
        { id: 'Com Espaço', tipo: 'pagina', href: '/agenda' },
        { id: 'g', tipo: 'grupo', rotulo: '', itens: [link('n')] },
      ],
    };
    const problemas = problemasDoMenu(menu, contexto());
    expect(problemas).toContainEqual('Item 1: escreva o texto do item.');
    expect(problemas).toContainEqual(expect.stringMatching(/^Item 2: o texto pode ter até 40/));
    expect(problemas).toContainEqual('Item 2: identificador inválido ou repetido.');
    expect(problemas).toContainEqual('Item 3: identificador inválido ou repetido.');
    expect(problemas).toContainEqual('Grupo 4: escreva o texto do item.');
  });

  it('lê o menu guardado sem confiar no formato', () => {
    expect(lerMenu(null)).toBeNull();
    expect(lerMenu({ itens: 'x' })).toBeNull();
    expect(lerMenu({ itens: [link('a'), { tipo: 'pagina' }, 'lixo', { id: 'g', tipo: 'grupo', rotulo: ' G ', itens: [link('b'), 3] }] })).toEqual({
      itens: [link('a'), { id: 'g', tipo: 'grupo', rotulo: 'G', itens: [link('b')] }],
    });
  });

  it('monta o menu da vitrine: só páginas no ar, textos padrão e grupos com algo dentro', () => {
    const menu: MenuDoPortal = {
      itens: [
        { id: 'inicio', tipo: 'pagina', href: '/' },
        {
          id: 'g',
          tipo: 'grupo',
          rotulo: 'Sobre a Câmara',
          itens: [
            { id: 'h', tipo: 'propria', paginaId: 'p1' },
            { id: 'c', tipo: 'propria', paginaId: 'p2', rotulo: 'Carta' },
            { id: 'fora', tipo: 'propria', paginaId: 'fora-do-ar' },
          ],
        },
        { id: 'vazio', tipo: 'grupo', rotulo: 'Some', itens: [{ id: 'x', tipo: 'propria', paginaId: 'fora-do-ar' }] },
        { id: 'prefeitura', tipo: 'externo', url: 'https://www.exemplo.gov.br', rotulo: 'Prefeitura' },
        { id: 'velha', tipo: 'pagina', href: '/pagina-que-saiu-do-template' },
      ],
    };
    const noAr = new Map([
      ['p1', { slug: 'historia-da-camara', titulo: 'História da Câmara' }],
      ['p2', { slug: 'carta-de-servicos', titulo: 'Carta de serviços ao cidadão' }],
    ]);
    expect(montarMenu(menu, PRONTAS, noAr)).toEqual([
      { tipo: 'link', id: 'inicio', href: '/', rotulo: 'Início', externo: false },
      {
        tipo: 'grupo',
        id: 'g',
        rotulo: 'Sobre a Câmara',
        itens: [
          { tipo: 'link', id: 'h', href: '/historia-da-camara', rotulo: 'História da Câmara', externo: false },
          { tipo: 'link', id: 'c', href: '/carta-de-servicos', rotulo: 'Carta', externo: false },
        ],
      },
      { tipo: 'link', id: 'prefeitura', href: 'https://www.exemplo.gov.br', rotulo: 'Prefeitura', externo: true },
    ]);
    expect(paginasPropriasDoMenu(menu)).toEqual(['p1', 'p2', 'fora-do-ar', 'fora-do-ar']);
  });

  it('a vitrine deixa de fora item com identificador fora do formato (gravado direto no banco)', () => {
    const menu: MenuDoPortal = {
      itens: [
        { id: 'x"] , *', tipo: 'pagina', href: '/agenda' },
        { id: 'Grupo Ruim', tipo: 'grupo', rotulo: 'Ruim', itens: [link('ok')] },
        link('noticias'),
      ],
    };
    expect(montarMenu(menu, PRONTAS, new Map()).map((item) => item.id)).toEqual(['noticias']);
  });
});
