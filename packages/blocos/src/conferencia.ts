/**
 * Conferência e normalização de uma página antes de publicar (Fase 6b). O rascunho é
 * guardado como o construtor manda (com o atalho pela metade, o título apagado); a
 * publicação só passa sem problemas, e o que vai para a vitrine é a página normalizada.
 */
import { BLOCOS_CAMARA_V1, type PropsDoBloco, type TipoDeBloco } from './camara-v1';
import { ehChaveDeArquivo } from './midia';
import { type BlocoDaPagina, ehObjeto, ehTipoDeBloco, lerPagina } from './pagina';
import type { DadosDaPagina } from './tipos';

/** Blocos numa página: bem mais do que uma página inicial usa, e longe de pesar na vitrine. */
export const MAXIMO_DE_BLOCOS = 30;

/** Tamanho dos dados da página (JSON), para o rascunho e a publicação. */
export const TAMANHO_MAXIMO_DA_PAGINA = 200_000;

export interface ProblemaDaPagina {
  /** O bloco com o problema (para o construtor selecionar); `null` quando é da página toda. */
  blocoId: string | null;
  /** Nome do bloco ("Acesso rápido"), para a frase. */
  bloco: string | null;
  mensagem: string;
  /** Campo da página com o problema (o título da página própria), para o construtor mostrar. */
  campo?: 'titulo';
}

const daPagina = (mensagem: string): ProblemaDaPagina => ({ blocoId: null, bloco: null, mensagem });

/**
 * A página inicial ou uma página própria do órgão (Fase 8a, ex.: História da Câmara). A
 * própria tem título (no topo da página, em `root.props.titulo`) e não leva abertura: a
 * abertura traz o nome da Câmara no título principal, e a página já tem o dela.
 */
export type TipoDePagina = 'inicial' | 'propria';

/** Tamanho do título de uma página própria. */
export const TAMANHO_DO_TITULO_DA_PAGINA = 120;

/** Blocos que só a página inicial aceita. */
export const BLOCOS_SO_DA_INICIAL: readonly TipoDeBloco[] = ['Abertura'];

/** O bloco pode entrar neste tipo de página? */
export function blocoPermitido(tipo: TipoDeBloco, tipoDePagina: TipoDePagina): boolean {
  return tipoDePagina === 'inicial' || !BLOCOS_SO_DA_INICIAL.includes(tipo);
}

/**
 * Os blocos de uma página própria para desenhar: os publicados que este tipo de página
 * aceita, sem a página padrão do template no lugar quando não há nenhum.
 */
export function blocosDaPaginaPropria(dados: unknown): BlocoDaPagina[] {
  return lerPagina(dados).blocos.filter((bloco) => blocoPermitido(bloco.tipo, 'propria'));
}

/** O título da raiz da página, sem os espaços das pontas (vazio se não houver). */
export function tituloDaPagina(dados: unknown): string {
  const raiz = ehObjeto(dados) && ehObjeto(dados.root) && ehObjeto(dados.root.props) ? dados.root.props : {};
  return typeof raiz.titulo === 'string' ? raiz.titulo.trim() : '';
}

/** O que precisa ser corrigido antes de publicar, na ordem dos blocos. Vazio: pode publicar. */
export function problemasDaPagina(dados: unknown, tipoDePagina: TipoDePagina = 'inicial'): ProblemaDaPagina[] {
  if (JSON.stringify(dados ?? null).length > TAMANHO_MAXIMO_DA_PAGINA) {
    return [daPagina('A página ficou grande demais: encurte os textos longos ou remova blocos.')];
  }
  const conteudo = ehObjeto(dados) && Array.isArray(dados.content) ? dados.content : null;
  if (!conteudo) return [daPagina('Os dados da página não puderam ser lidos.')];
  if (conteudo.length === 0) return [daPagina('A página precisa de pelo menos um bloco.')];

  const problemas: ProblemaDaPagina[] = [];
  if (tipoDePagina === 'propria') {
    const titulo = tituloDaPagina(dados);
    if (!titulo) problemas.push({ ...daPagina('Dê um título à página (em "Página", na barra da direita).'), campo: 'titulo' });
    else if (titulo.length > TAMANHO_DO_TITULO_DA_PAGINA) {
      problemas.push({ ...daPagina(`O título da página pode ter até ${TAMANHO_DO_TITULO_DA_PAGINA} caracteres.`), campo: 'titulo' });
    }
  }
  if (conteudo.length > MAXIMO_DE_BLOCOS) problemas.push(daPagina(`A página pode ter até ${MAXIMO_DE_BLOCOS} blocos.`));

  let aberturas = 0;
  conteudo.forEach((bloco, indice) => {
    const props = ehObjeto(bloco) && ehObjeto(bloco.props) ? bloco.props : null;
    const blocoId = props && typeof props.id === 'string' ? props.id : null;
    if (!ehObjeto(bloco) || !ehTipoDeBloco(bloco.type) || !props) {
      problemas.push({ blocoId, bloco: null, mensagem: `O bloco ${indice + 1} é de um tipo que este template não tem: remova-o.` });
      return;
    }
    const definicao = BLOCOS_CAMARA_V1[bloco.type];
    if (!blocoPermitido(bloco.type, tipoDePagina)) {
      problemas.push({ blocoId, bloco: definicao.rotulo, mensagem: 'este bloco é só da página inicial: remova-o desta página.' });
      return;
    }
    if (bloco.type === 'Abertura') {
      aberturas += 1;
      if (aberturas > 1) {
        problemas.push({
          blocoId,
          bloco: definicao.rotulo,
          mensagem: 'a página só pode ter uma abertura (ela traz o nome da Câmara no título principal).',
        });
      }
    }
    for (const mensagem of definicao.conferir(props)) problemas.push({ blocoId, bloco: definicao.rotulo, mensagem });
  });
  return problemas;
}

/**
 * A página como vai para a vitrine: só os blocos conhecidos, cada propriedade conferida
 * (espaços das pontas tirados, padrões aplicados) e `id` sem repetição.
 */
export function normalizarPagina(dados: unknown, tipoDePagina: TipoDePagina = 'inicial'): DadosDaPagina {
  const { blocos } = lerPagina(dados);
  const titulo =
    tituloDaPagina(dados).slice(0, TAMANHO_DO_TITULO_DA_PAGINA) || (tipoDePagina === 'inicial' ? 'Página inicial' : 'Página');
  const usados = new Set<string>();
  return {
    root: { props: { titulo } },
    content: blocos.map((bloco) => {
      let id = bloco.id;
      for (let n = 2; usados.has(id); n += 1) id = `${bloco.id}-${n}`;
      usados.add(id);
      return { type: bloco.tipo, props: { ...bloco.props, id } };
    }),
  };
}

/** Uma imagem que a página usa, com o lugar dela (para a mensagem, se ela não existir mais). */
export interface ImagemNaPagina {
  blocoId: string | null;
  bloco: string;
  /** "a capa", "destaque 2". */
  onde: string;
  chave: string;
}

/**
 * As imagens da biblioteca que a página usa (capa do vídeo, imagens dos destaques, fundo
 * do banner). A publicação confere no banco que cada uma existe, é imagem e é do órgão.
 */
export function imagensDaPagina(dados: unknown): ImagemNaPagina[] {
  const conteudo = ehObjeto(dados) && Array.isArray(dados.content) ? dados.content : [];
  const imagens: ImagemNaPagina[] = [];
  for (const bloco of conteudo) {
    if (!ehObjeto(bloco) || !ehObjeto(bloco.props) || !ehTipoDeBloco(bloco.type)) continue;
    const { props } = bloco;
    const blocoId = typeof props.id === 'string' ? props.id : null;
    const nome = BLOCOS_CAMARA_V1[bloco.type].rotulo;
    if (bloco.type === 'Video' && ehChaveDeArquivo(props.capa)) imagens.push({ blocoId, bloco: nome, onde: 'a capa', chave: props.capa });
    if (bloco.type === 'Banner' && ehChaveDeArquivo(props.imagem)) imagens.push({ blocoId, bloco: nome, onde: 'a imagem', chave: props.imagem });
    if (bloco.type === 'Destaques' && Array.isArray(props.itens)) {
      props.itens.forEach((item, indice) => {
        if (ehObjeto(item) && ehChaveDeArquivo(item.imagem)) imagens.push({ blocoId, bloco: nome, onde: `destaque ${indice + 1}`, chave: item.imagem });
      });
    }
  }
  return imagens;
}

/** Propriedades de um bloco recém-incluído no construtor: os padrões do esquema. */
export function propsPadraoDoBloco<T extends TipoDeBloco>(tipo: T): PropsDoBloco<T> {
  return BLOCOS_CAMARA_V1[tipo].esquema.parse({}) as PropsDoBloco<T>;
}

/**
 * A página com as propriedades que faltam em cada bloco preenchidas pelo padrão. Página
 * publicada antes de um campo existir (o fundo da abertura, o layout das notícias) abre
 * no construtor já com o valor que a vitrine usa, e não com o campo em branco.
 */
export function comPropsPadrao(dados: DadosDaPagina): DadosDaPagina {
  return {
    ...dados,
    content: dados.content.map((bloco) => (ehTipoDeBloco(bloco.type) ? { ...bloco, props: { ...propsPadraoDoBloco(bloco.type), ...bloco.props } } : bloco)),
  };
}
