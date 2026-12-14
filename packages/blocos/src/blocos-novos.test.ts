import { describe, expect, it } from 'vitest';
import { AVISO_DO_EXEMPLO, LIMITES_CAMARA_V1, NUMEROS_DE_EXEMPLO } from './camara-v1';
import { comPropsPadrao, imagensDaPagina, problemasDaPagina } from './conferencia';
import { lerPagina } from './pagina';
import type { DadosDaPagina } from './tipos';

const pagina = (...content: unknown[]) => ({ root: { props: { titulo: 'Página inicial' } }, content });
const CHAVE = 'AbCdEfGhIjKlMnOpQrStUv';
const mensagens = (dados: unknown) => problemasDaPagina(dados).map(({ blocoId, mensagem }) => [blocoId, mensagem]);

describe('abertura e últimas notícias: opções de desenho', () => {
  it('página publicada antes das opções abre com o padrão (arcos, cartão flutuante, bento)', () => {
    const { blocos } = lerPagina(
      pagina(
        { type: 'Abertura', props: { id: 'a', resumo: '', mostrarAgenda: true } },
        { type: 'UltimasNoticias', props: { id: 'n', titulo: 'Notícias', quantidade: 3 } },
      ),
    );
    expect(blocos[0]).toMatchObject({ tipo: 'Abertura', props: { fundo: 'padrao', cartaoFlutuante: true } });
    expect(blocos[1]).toMatchObject({ tipo: 'UltimasNoticias', props: { quantidade: 3, layout: 'bento' } });
  });

  it('valor desconhecido vira o padrão, sem derrubar o bloco', () => {
    const { blocos } = lerPagina(
      pagina(
        { type: 'Abertura', props: { id: 'a', fundo: 'neon', cartaoFlutuante: 'sim' } },
        { type: 'UltimasNoticias', props: { id: 'n', titulo: 'Notícias', quantidade: 4, layout: 'mosaico' } },
      ),
    );
    expect(blocos[0]).toMatchObject({ props: { fundo: 'padrao', cartaoFlutuante: true } });
    expect(blocos[1]).toMatchObject({ props: { quantidade: 4, layout: 'bento' } });
  });

  it('o construtor abre a página antiga com os campos novos preenchidos, sem mexer no resto', () => {
    const antiga: DadosDaPagina = {
      root: { props: { titulo: 'Página inicial' } },
      content: [
        { type: 'Abertura', props: { id: 'a', resumo: 'Olá', mostrarAgenda: false } },
        { type: 'UltimasNoticias', props: { id: 'n', titulo: 'Notícias', quantidade: 2, layout: 'lista' } },
        { type: 'Carrossel', props: { id: 'x' } },
      ],
    };
    expect(comPropsPadrao(antiga).content).toEqual([
      { type: 'Abertura', props: { id: 'a', resumo: 'Olá', mostrarAgenda: false, fundo: 'padrao', cartaoFlutuante: true } },
      { type: 'UltimasNoticias', props: { id: 'n', titulo: 'Notícias', quantidade: 2, layout: 'lista' } },
      { type: 'Carrossel', props: { id: 'x' } },
    ]);
  });
});

describe('bloco de números', () => {
  const numeros = (itens: unknown, extra: Record<string, unknown> = {}) => ({
    type: 'Numeros',
    props: { id: 'num', titulo: 'A Câmara em números', fundo: 'cor', itens, ...extra },
  });

  it('os números de exemplo não publicam: a Câmara precisa pôr os dela', () => {
    expect(mensagens(pagina(numeros(NUMEROS_DE_EXEMPLO)))).toEqual(
      NUMEROS_DE_EXEMPLO.map((_, indice) => [
        'num',
        `número ${indice + 1}: ainda é o exemplo. Troque pelo número real da Câmara e apague o aviso da descrição (ou remova o número).`,
      ]),
    );
    // Trocou o número, mas deixou o aviso de exemplo na descrição: ainda não publica.
    const meioTrocado = [{ numero: '31', rotulo: 'Sessões realizadas', descricao: AVISO_DO_EXEMPLO }];
    expect(mensagens(pagina(numeros(meioTrocado)))).toHaveLength(1);
    // O número real pode ser igual ao do exemplo: apagado o aviso, publica.
    expect(problemasDaPagina(pagina(numeros([{ numero: '48', rotulo: 'Sessões realizadas', descricao: 'em 2026' }])))).toEqual([]);
  });

  it('aponta número vazio, sem algarismo, sem nome e números demais', () => {
    expect(
      mensagens(
        pagina(
          numeros([
            { numero: '', rotulo: 'Leis' },
            { numero: 'muitos', rotulo: 'Projetos' },
            { numero: '12', rotulo: '' },
            { numero: '1'.repeat(LIMITES_CAMARA_V1.numero + 1), rotulo: 'Longo' },
          ]),
        ),
      ),
    ).toEqual([
      ['num', 'número 1: falta o número.'],
      ['num', 'número 2: escreva o número com algarismos (como 42, 5.000 ou 98%).'],
      ['num', 'número 3: falta dizer o que o número conta.'],
      ['num', `número 4: o número passa de ${LIMITES_CAMARA_V1.numero} caracteres.`],
    ]);
    const sete = Array.from({ length: 7 }, (_, n) => ({ numero: String(n + 1), rotulo: `Item ${n}` }));
    expect(mensagens(pagina(numeros(sete)))).toEqual([['num', 'no máximo 6 números.']]);
    expect(mensagens(pagina(numeros([])))).toEqual([['num', 'inclua pelo menos um número.']]);
  });

  it('números de verdade publicam, com ou sem título', () => {
    const itens = [
      { numero: '42', rotulo: 'Projetos aprovados', descricao: 'em 2026' },
      { numero: 'R$ 1,2 mi', rotulo: 'Devolvidos ao Executivo', descricao: '' },
    ];
    expect(problemasDaPagina(pagina(numeros(itens)))).toEqual([]);
    expect(problemasDaPagina(pagina(numeros(itens, { titulo: '' })))).toEqual([]);
  });

  it('a vitrine desenha só os números completos, e o fundo desconhecido vira a cor da Câmara', () => {
    const { blocos } = lerPagina(
      pagina(numeros([{ numero: '42', rotulo: 'Projetos' }, { numero: 'sem algarismo', rotulo: 'Fora' }, 'lixo'], { fundo: 'xadrez' })),
    );
    expect(blocos[0]).toMatchObject({ tipo: 'Numeros', props: { fundo: 'cor', itens: [{ numero: '42', rotulo: 'Projetos', descricao: '' }] } });
  });
});

describe('banner de campanha', () => {
  const banner = (extra: Record<string, unknown>) => ({
    type: 'Banner',
    props: { id: 'ban', titulo: 'Vacinação', texto: '', imagem: '', descricaoDaImagem: '', botao: '', link: '', ...extra },
  });

  it('título obrigatório; texto e link do botão andam juntos', () => {
    expect(mensagens(pagina(banner({ titulo: ' ', botao: 'Saiba mais' })))).toEqual([
      ['ban', 'falta o título.'],
      ['ban', 'falta o link do botão (ou apague o texto do botão).'],
    ]);
    expect(mensagens(pagina(banner({ link: '/agenda' })))).toEqual([['ban', 'falta o texto do botão (ou apague o link).']]);
    expect(mensagens(pagina(banner({ botao: 'Participe', link: 'javascript:alert(1)' })))).toEqual([
      ['ban', 'o link do botão precisa ser uma página do portal (como /agenda) ou um endereço https completo.'],
    ]);
    const enorme = `/agenda?${'a'.repeat(LIMITES_CAMARA_V1.endereco)}`;
    expect(mensagens(pagina(banner({ botao: 'Participe', link: enorme })))).toEqual([
      ['ban', `o link do botão passa de ${LIMITES_CAMARA_V1.endereco} caracteres.`],
    ]);
    expect(lerPagina(pagina(banner({ botao: 'Participe', link: enorme }))).blocos[0]).toMatchObject({ props: { link: '' } });
  });

  it('imagem de fundo pede a descrição (eMAG)', () => {
    expect(mensagens(pagina(banner({ imagem: CHAVE })))).toEqual([['ban', 'descreva a imagem para quem não enxerga (eMAG).']]);
    expect(mensagens(pagina(banner({ imagem: 'não é chave', descricaoDaImagem: 'Foto' })))).toEqual([['ban', 'escolha a imagem de novo.']]);
  });

  it('banner completo publica, com imagem ou só com a cor da Câmara', () => {
    expect(problemasDaPagina(pagina(banner({ botao: 'Participe', link: '/ouvidoria' })))).toEqual([]);
    expect(
      problemasDaPagina(pagina(banner({ imagem: CHAVE, descricaoDaImagem: 'Plenário lotado', botao: 'Veja', link: 'https://www.gov.br/' }))),
    ).toEqual([]);
  });

  it('a vitrine descarta link inválido, e a publicação confere a imagem no banco', () => {
    const { blocos } = lerPagina(pagina(banner({ botao: 'Veja', link: '//golpe.example', imagem: 'x' })));
    expect(blocos[0]).toMatchObject({ tipo: 'Banner', props: { link: '', imagem: '', botao: 'Veja' } });
    expect(imagensDaPagina(pagina(banner({ imagem: CHAVE })))).toEqual([{ blocoId: 'ban', bloco: 'Banner de campanha', onde: 'a imagem', chave: CHAVE }]);
  });
});

describe('etiqueta dos destaques', () => {
  it('aparece na vitrine e tem limite de tamanho', () => {
    const item = { imagem: CHAVE, descricao: 'Selo', titulo: 'Transparência', etiqueta: 'PNTP 2026', texto: '', href: '' };
    const { blocos } = lerPagina(pagina({ type: 'Destaques', props: { id: 'd', titulo: 'Destaques', itens: [item] } }));
    expect(blocos[0]).toMatchObject({ props: { itens: [{ etiqueta: 'PNTP 2026' }] } });

    const longa = { ...item, etiqueta: 'x'.repeat(LIMITES_CAMARA_V1.etiqueta + 1) };
    expect(mensagens(pagina({ type: 'Destaques', props: { id: 'd', titulo: 'Destaques', itens: [longa] } }))).toEqual([
      ['d', `destaque 1: a etiqueta passa de ${LIMITES_CAMARA_V1.etiqueta} caracteres.`],
    ]);
  });
});
