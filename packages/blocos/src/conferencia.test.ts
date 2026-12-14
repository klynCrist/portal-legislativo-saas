import { describe, expect, it } from 'vitest';
import { ACESSO_RAPIDO_PADRAO, camposDeTextoRico, LIMITES_CAMARA_V1, PAGINA_INICIAL_CAMARA_V1 } from './camara-v1';
import { normalizarPagina, problemasDaPagina, propsPadraoDoBloco, TAMANHO_MAXIMO_DA_PAGINA } from './conferencia';

const pagina = (...content: unknown[]) => ({ root: { props: { titulo: 'Página inicial' } }, content });

describe('conferência antes de publicar', () => {
  it('a página inicial padrão passa sem problemas', () => {
    expect(problemasDaPagina(PAGINA_INICIAL_CAMARA_V1)).toEqual([]);
  });

  it('página vazia, ilegível ou grande demais não publica', () => {
    expect(problemasDaPagina(pagina())).toEqual([{ blocoId: null, bloco: null, mensagem: 'A página precisa de pelo menos um bloco.' }]);
    expect(problemasDaPagina('não é página')[0]?.mensagem).toBe('Os dados da página não puderam ser lidos.');
    const enorme = pagina({ type: 'Texto', props: { id: 't', titulo: '', texto: 'a'.repeat(TAMANHO_MAXIMO_DA_PAGINA) } });
    expect(problemasDaPagina(enorme)[0]?.mensagem).toMatch(/grande demais/);
  });

  it('aponta cada problema no bloco certo, em vez de trocar pelo padrão em silêncio', () => {
    const problemas = problemasDaPagina(
      pagina(
        { type: 'Abertura', props: { id: 'a1', resumo: '', mostrarAgenda: true } },
        { type: 'Abertura', props: { id: 'a2', resumo: '', mostrarAgenda: false } },
        {
          type: 'AcessoRapido',
          props: {
            id: 'acesso',
            titulo: '  ',
            itens: [
              { rotulo: 'Agenda', href: '/agenda', icone: 'calendario' },
              { rotulo: '', href: '/ouvidoria', icone: 'balao' },
              { rotulo: 'Golpe', href: 'javascript:alert(1)', icone: 'documento' },
              { rotulo: 'Outro site', href: '//golpe.example', icone: 'globo' },
            ],
          },
        },
        { type: 'UltimasNoticias', props: { id: 'noticias', titulo: 'Notícias', quantidade: 9 } },
        { type: 'Texto', props: { id: 'texto', titulo: 'Aviso', texto: '   ' } },
        { type: 'Carrossel', props: { id: 'desconhecido' } },
      ),
    );
    expect(problemas.map(({ blocoId, mensagem }) => [blocoId, mensagem])).toEqual([
      ['a2', 'a página só pode ter uma abertura (ela traz o nome da Câmara no título principal).'],
      ['acesso', 'falta o título.'],
      ['acesso', 'atalho 2: falta o nome.'],
      ['acesso', 'atalho 3: o link precisa ser uma página do portal (como /agenda) ou um endereço https completo.'],
      ['acesso', 'atalho 4: o link precisa ser uma página do portal (como /agenda) ou um endereço https completo.'],
      ['noticias', 'escolha de 1 a 6 notícias.'],
      ['texto', 'o texto está vazio. Escreva o texto ou remova o bloco.'],
      ['desconhecido', 'O bloco 6 é de um tipo que este template não tem: remova-o.'],
    ]);
    expect(problemas[1]?.bloco).toBe('Acesso rápido');
  });

  it('acesso rápido sem atalhos ou com atalhos demais', () => {
    const semAtalhos = problemasDaPagina(pagina({ type: 'AcessoRapido', props: { id: 'a', titulo: 'Acesso', itens: [] } }));
    expect(semAtalhos.map((p) => p.mensagem)).toEqual(['inclua pelo menos um atalho.']);
    const itens = Array.from({ length: 9 }, (_, n) => ({ rotulo: `Atalho ${n}`, href: '/agenda', icone: 'documento' }));
    const demais = problemasDaPagina(pagina({ type: 'AcessoRapido', props: { id: 'a', titulo: 'Acesso', itens } }));
    expect(demais.map((p) => p.mensagem)).toEqual(['no máximo 8 atalhos.']);
  });
});

describe('bloco Texto em texto rico', () => {
  it('confere o texto sem a formatação: vazio e limite', () => {
    const vazio = problemasDaPagina(pagina({ type: 'Texto', props: { id: 't', titulo: '', texto: '<p></p><p><br></p>' } }));
    expect(vazio.map((p) => p.mensagem)).toEqual(['o texto está vazio. Escreva o texto ou remova o bloco.']);

    // A formatação não conta: 4 mil letras com muito negrito passam.
    const formatado = `<p>${'<strong>abcd</strong>'.repeat(1000)}</p>`;
    expect(problemasDaPagina(pagina({ type: 'Texto', props: { id: 't', titulo: '', texto: formatado } }))).toEqual([]);

    const grande = `<p>${'a'.repeat(LIMITES_CAMARA_V1.texto + 1)}</p>`;
    expect(problemasDaPagina(pagina({ type: 'Texto', props: { id: 't', titulo: '', texto: grande } })).map((p) => p.mensagem)).toEqual([
      `o texto passa de ${LIMITES_CAMARA_V1.texto} caracteres.`,
    ]);
  });

  it('só o bloco Texto tem propriedade em texto rico', () => {
    expect(camposDeTextoRico('Texto')).toEqual(['texto']);
    expect(camposDeTextoRico('Destaques')).toEqual([]);
  });
});

describe('normalização da página publicada', () => {
  it('tira os espaços, aplica os padrões, deixa de fora o desconhecido e não repete id', () => {
    const normalizada = normalizarPagina(
      pagina(
        { type: 'Texto', props: { id: 'bloco', titulo: '  Aviso  ', texto: ' Texto. ' } },
        { type: 'Agenda', props: { id: 'bloco', titulo: 'Agenda' } },
        { type: 'Carrossel', props: { id: 'x' } },
      ),
    );
    expect(normalizada).toEqual({
      root: { props: { titulo: 'Página inicial' } },
      content: [
        { type: 'Texto', props: { id: 'bloco', titulo: 'Aviso', texto: 'Texto.' } },
        { type: 'Agenda', props: { id: 'bloco-2', titulo: 'Agenda', quantidade: 3 } },
      ],
    });
  });
});

describe('bloco recém-incluído', () => {
  it('começa com os padrões do esquema', () => {
    expect(propsPadraoDoBloco('Texto')).toEqual({ titulo: '', texto: '' });
    expect(propsPadraoDoBloco('AcessoRapido').itens.map((item) => item.href)).toEqual(ACESSO_RAPIDO_PADRAO.map((item) => item.href));
    expect(propsPadraoDoBloco('UltimasNoticias')).toEqual({ titulo: 'Últimas notícias', quantidade: 5, layout: 'bento' });
  });
});
