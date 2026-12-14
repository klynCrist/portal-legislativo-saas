import { describe, expect, it } from 'vitest';
import { ACESSO_RAPIDO_PADRAO, enderecoDoBloco, PAGINA_INICIAL_CAMARA_V1 } from './camara-v1';
import { blocosDaPaginaInicial, lerPagina, paginaInicialPadrao } from './pagina';

describe('página por blocos', () => {
  it('a página inicial padrão tem só blocos válidos', () => {
    const { blocos, ignorados } = lerPagina(PAGINA_INICIAL_CAMARA_V1);
    expect(ignorados).toBe(0);
    expect(blocos.map((bloco) => bloco.tipo)).toEqual(['Abertura', 'AcessoRapido', 'UltimasNoticias', 'MesaDiretora']);
  });

  it('bloco desconhecido ou sem propriedades fica de fora; propriedade com defeito vira o padrão', () => {
    const { blocos, ignorados } = lerPagina({
      root: { props: {} },
      content: [
        { type: 'Carrossel', props: { id: 'x' } },
        'lixo',
        { type: 'Texto' },
        { type: 'UltimasNoticias', props: { id: 'n', titulo: 42, quantidade: 99 } },
        { type: 'Texto', props: { titulo: 'Horários', texto: 'Das 8h às 14h.' } },
      ],
    });
    expect(ignorados).toBe(3);
    expect(blocos).toEqual([
      { id: 'n', tipo: 'UltimasNoticias', props: { titulo: 'Últimas notícias', quantidade: 5, layout: 'bento' } },
      { id: 'Texto-4', tipo: 'Texto', props: { titulo: 'Horários', texto: 'Das 8h às 14h.' } },
    ]);
  });

  it('acesso rápido: item com link perigoso ou sem rótulo sai; sem nenhum item bom, volta a lista padrão', () => {
    const [bloco] = lerPagina({
      content: [
        {
          type: 'AcessoRapido',
          props: {
            id: 'a',
            itens: [
              { rotulo: 'Licitações', href: '/transparencia', icone: 'grafico' },
              { rotulo: 'Golpe', href: 'javascript:alert(1)', icone: 'documento' },
              { rotulo: '', href: '/agenda', icone: 'calendario' },
              { rotulo: 'Portal externo', href: 'https://portal.exemplo.gov.br', icone: 'inexistente' },
            ],
          },
        },
      ],
    }).blocos;
    expect(bloco?.tipo === 'AcessoRapido' && bloco.props.itens).toEqual([
      { rotulo: 'Licitações', descricao: '', href: '/transparencia', icone: 'grafico' },
      { rotulo: 'Portal externo', descricao: '', href: 'https://portal.exemplo.gov.br', icone: 'documento' },
    ]);
    const [vazio] = lerPagina({ content: [{ type: 'AcessoRapido', props: { id: 'b', itens: [] } }] }).blocos;
    expect(vazio?.tipo === 'AcessoRapido' && vazio.props.itens).toHaveLength(ACESSO_RAPIDO_PADRAO.length);
  });

  it('sem página publicada (ou sem nenhum bloco bom), a padrão do template', () => {
    expect(blocosDaPaginaInicial(null, 'camara', 1).map((bloco) => bloco.id)).toEqual([
      'abertura',
      'acesso-rapido',
      'ultimas-noticias',
      'mesa-diretora',
    ]);
    expect(blocosDaPaginaInicial({ content: [{ type: 'Inexistente', props: { id: 'z' } }] }, 'camara', 1)).toHaveLength(4);
    expect(blocosDaPaginaInicial({ content: [{ type: 'Texto', props: { id: 't', texto: 'Oi' } }] }, 'camara', 1)).toHaveLength(1);
    expect(paginaInicialPadrao('outro', 9)).toBe(PAGINA_INICIAL_CAMARA_V1);
  });

  it('links de bloco: página do portal ou https completo', () => {
    expect(['/agenda', '/documentos?tipo=lei', '/transparencia#receitas', 'https://www.gov.br/anpd'].every(enderecoDoBloco)).toBe(true);
    expect(['//outro.site', 'javascript:alert(1)', 'http://inseguro.test', 'agenda', 'https://localhost', 'https://u:s@site.test'].some(enderecoDoBloco)).toBe(false);
  });
});
