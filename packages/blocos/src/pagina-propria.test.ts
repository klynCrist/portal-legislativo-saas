import { describe, expect, it } from 'vitest';
import { blocoPermitido, blocosDaPaginaPropria, normalizarPagina, problemasDaPagina, tituloDaPagina } from './conferencia';
import { paginaEmBranco } from './pagina';
import { textoDaPagina } from './texto';

const texto = (id: string, conteudo: string) => ({ type: 'Texto', props: { id, titulo: 'Fundação', texto: conteudo } });

describe('página própria (Fase 8a)', () => {
  it('começa em branco, só com o título', () => {
    expect(paginaEmBranco('História')).toEqual({ root: { props: { titulo: 'História' } }, content: [] });
  });

  it('não aceita a abertura, que é só da página inicial', () => {
    expect(blocoPermitido('Abertura', 'propria')).toBe(false);
    expect(blocoPermitido('Abertura', 'inicial')).toBe(true);
    expect(blocoPermitido('Texto', 'propria')).toBe(true);

    const dados = {
      root: { props: { titulo: 'História' } },
      content: [{ type: 'Abertura', props: { id: 'abertura' } }, texto('t', '<p>Texto.</p>')],
    };
    const problemas = problemasDaPagina(dados, 'propria');
    expect(problemas).toContainEqual({ blocoId: 'abertura', bloco: 'Abertura', mensagem: expect.stringMatching(/só da página inicial/) });
    expect(problemasDaPagina(dados, 'inicial').some((problema) => /só da página inicial/.test(problema.mensagem))).toBe(false);
  });

  it('na vitrine, desenha só os blocos que a página própria aceita, sem a página padrão no lugar', () => {
    const dados = {
      root: { props: { titulo: 'História' } },
      content: [{ type: 'Abertura', props: { id: 'abertura' } }, texto('t', '<p>Texto.</p>')],
    };
    expect(blocosDaPaginaPropria(dados).map((bloco) => bloco.tipo)).toEqual(['Texto']);
    expect(blocosDaPaginaPropria(paginaEmBranco('História'))).toEqual([]);
  });

  it('precisa de título (no tamanho do construtor) e de pelo menos um bloco', () => {
    const semTitulo = { root: { props: { titulo: '  ' } }, content: [texto('t', '<p>Texto.</p>')] };
    expect(problemasDaPagina(semTitulo, 'propria').map((problema) => problema.mensagem)).toContainEqual(expect.stringMatching(/título/));
    expect(problemasDaPagina(semTitulo, 'inicial')).toEqual([]);

    const longo = { root: { props: { titulo: 'x'.repeat(121) } }, content: [texto('t', '<p>Texto.</p>')] };
    expect(problemasDaPagina(longo, 'propria').map((problema) => problema.mensagem)).toContainEqual(expect.stringMatching(/até 120/));

    expect(problemasDaPagina(paginaEmBranco('História'), 'propria').map((problema) => problema.mensagem)).toEqual([
      'A página precisa de pelo menos um bloco.',
    ]);
  });

  it('a normalização guarda o título da própria e mantém o padrão da inicial', () => {
    const dados = { root: { props: { titulo: '  História da Câmara ' } }, content: [texto('t', '<p>Texto.</p>')] };
    expect(normalizarPagina(dados, 'propria').root.props.titulo).toBe('História da Câmara');
    expect(normalizarPagina({ root: { props: {} }, content: [] }, 'inicial').root.props.titulo).toBe('Página inicial');
    expect(tituloDaPagina(dados)).toBe('História da Câmara');
  });
});

describe('texto da página para a busca', () => {
  it('junta os textos dos blocos sem marcações, sem endereços nem opções de desenho', () => {
    const dados = {
      root: { props: { titulo: 'História' } },
      content: [
        texto('t', '<p>A Câmara foi instalada em <strong>1863</strong>.</p><ul><li>Primeira sessão</li></ul>'),
        {
          type: 'Destaques',
          props: {
            id: 'd',
            titulo: 'Saiba mais',
            itens: [{ imagem: 'ChaveDaImagemDoTeste12', descricao: 'Fachada antiga', titulo: 'Prédio histórico', etiqueta: '', texto: '', href: '/sobre' }],
          },
        },
      ],
    };
    const resultado = textoDaPagina(dados);
    expect(resultado).toContain('A Câmara foi instalada em 1863');
    expect(resultado).toContain('Primeira sessão');
    expect(resultado).toContain('Prédio histórico');
    expect(resultado).toContain('Fachada antiga');
    expect(resultado).not.toMatch(/strong|<p>|\/sobre|ChaveDaImagem/);
  });

  it('página sem blocos tem texto vazio', () => {
    expect(textoDaPagina(paginaEmBranco('História'))).toBe('');
  });
});
