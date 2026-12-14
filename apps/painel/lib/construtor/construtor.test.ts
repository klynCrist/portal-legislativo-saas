import { BLOCOS_CAMARA_V1, BLOCOS_SO_DA_INICIAL, PAGINA_INICIAL_CAMARA_V1, paginaEmBranco, type TipoDeBloco } from '@portal/blocos';
import { describe, expect, it } from 'vitest';
import { criarConfigDoConstrutor, DICIONARIO_DO_CONSTRUTOR } from './config';
import { assinaturaDoRascunho, dadosParaOConstrutor, paraRascunho } from './dados';

const TIPOS = Object.keys(BLOCOS_CAMARA_V1) as TipoDeBloco[];
// O campo de imagem de verdade usa Server Actions, e o de texto rico, o editor; aqui basta um desenho vazio.
const configDoConstrutor = criarConfigDoConstrutor(
  () => null,
  () => null,
);

describe('configuração do construtor', () => {
  it('oferece exatamente os blocos do template, cada um com um campo por propriedade', () => {
    expect(Object.keys(configDoConstrutor.components).sort()).toEqual([...TIPOS].sort());
    for (const tipo of TIPOS) {
      const componente = configDoConstrutor.components[tipo];
      const propriedades = Object.keys(BLOCOS_CAMARA_V1[tipo].esquema.shape).sort();
      expect(Object.keys(componente.fields ?? {}).sort(), tipo).toEqual(propriedades);
      expect(Object.keys(componente.defaultProps ?? {}).sort(), tipo).toEqual(propriedades);
      expect(componente.label).toBe(BLOCOS_CAMARA_V1[tipo].rotulo);
    }
  });

  it('a página própria tem o título na raiz e não tem os blocos só da inicial (Fase 8a)', () => {
    const daPropria = criarConfigDoConstrutor(
      () => null,
      () => null,
      'propria',
    );
    const esperados = TIPOS.filter((tipo) => !BLOCOS_SO_DA_INICIAL.includes(tipo)).sort();
    expect(Object.keys(daPropria.components).sort()).toEqual(esperados);
    expect(esperados).not.toContain('Abertura');
    expect(Object.keys(daPropria.root?.fields ?? {})).toEqual(['titulo']);
    expect(daPropria.root?.defaultProps).toEqual({ titulo: '' });
    // A inicial continua sem campos na raiz: o título dela é fixo.
    expect(configDoConstrutor.root?.fields).toBeUndefined();
  });

  it('a interface do Puck fala português', () => {
    expect(DICIONARIO_DO_CONSTRUTOR['header-publish']).toBe('Publicar');
    expect(Object.values(DICIONARIO_DO_CONSTRUTOR).every((texto) => typeof texto === 'string' && texto.length > 0)).toBe(true);
  });
});

describe('dados do construtor', () => {
  it('o rascunho guarda só a raiz e os blocos, sem o resto do estado do Puck', () => {
    const doPuck = {
      root: { props: { titulo: 'Página inicial' } },
      content: [
        { type: 'Texto', props: { id: 't1', titulo: '', texto: 'Olá' }, readOnly: { texto: true } },
        { type: 'Texto', props: { titulo: 'sem id' } },
        'lixo',
      ],
      zones: { 'qualquer:zona': [] },
    };
    expect(paraRascunho(doPuck)).toEqual({
      root: { props: { titulo: 'Página inicial' } },
      content: [{ type: 'Texto', props: { id: 't1', titulo: '', texto: 'Olá' } }],
    });
    // Abrir e não mexer: a comparação ignora o que o Puck acrescenta.
    expect(assinaturaDoRascunho(doPuck)).toBe(assinaturaDoRascunho(paraRascunho(doPuck)));
  });

  it('página própria sem blocos abre como está, sem a página padrão do template', () => {
    const pagina = { rascunho: null, publicado: paginaEmBranco('História'), template: 'camara', templateVersao: 1 };
    expect(dadosParaOConstrutor(pagina, 'propria')).toEqual({ root: { props: { titulo: 'História' } }, content: [] });
    expect(dadosParaOConstrutor(pagina, 'inicial').content.length).toBeGreaterThan(0);
  });

  it('abre o rascunho; sem ele, o publicado; sem bloco que sirva, a página padrão do template', () => {
    const rascunho = { root: { props: {} }, content: [{ type: 'Texto', props: { id: 'r', texto: 'Rascunho' } }] };
    const publicado = { root: { props: {} }, content: [{ type: 'Agenda', props: { id: 'p', titulo: 'Agenda', quantidade: 3 } }] };
    const base = { template: 'camara', templateVersao: 1 };
    expect(dadosParaOConstrutor({ ...base, rascunho, publicado }).content[0]?.props.id).toBe('r');
    expect(dadosParaOConstrutor({ ...base, rascunho: null, publicado }).content[0]?.props.id).toBe('p');
    expect(dadosParaOConstrutor({ ...base, rascunho: null, publicado: { content: [{ type: 'Carrossel', props: { id: 'x' } }] } })).toEqual(
      paraRascunho(PAGINA_INICIAL_CAMARA_V1),
    );
  });
});
