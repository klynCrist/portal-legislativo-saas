/**
 * Conferência e normalização de uma página antes de publicar (Fase 6b). O rascunho é
 * guardado como o construtor manda (com o atalho pela metade, o título apagado); a
 * publicação só passa sem problemas, e o que vai para a vitrine é a página normalizada.
 */
import { BLOCOS_CAMARA_V1, type PropsDoBloco, type TipoDeBloco } from './camara-v1';
import { ehChaveDeArquivo } from './midia';
import { ehObjeto, ehTipoDeBloco, lerPagina } from './pagina';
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
}

const daPagina = (mensagem: string): ProblemaDaPagina => ({ blocoId: null, bloco: null, mensagem });

/** O que precisa ser corrigido antes de publicar, na ordem dos blocos. Vazio: pode publicar. */
export function problemasDaPagina(dados: unknown): ProblemaDaPagina[] {
  if (JSON.stringify(dados ?? null).length > TAMANHO_MAXIMO_DA_PAGINA) {
    return [daPagina('A página ficou grande demais: encurte os textos longos ou remova blocos.')];
  }
  const conteudo = ehObjeto(dados) && Array.isArray(dados.content) ? dados.content : null;
  if (!conteudo) return [daPagina('Os dados da página não puderam ser lidos.')];
  if (conteudo.length === 0) return [daPagina('A página precisa de pelo menos um bloco.')];

  const problemas: ProblemaDaPagina[] = [];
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
export function normalizarPagina(dados: unknown): DadosDaPagina {
  const { blocos } = lerPagina(dados);
  const raiz = ehObjeto(dados) && ehObjeto(dados.root) && ehObjeto(dados.root.props) ? dados.root.props : {};
  const titulo = typeof raiz.titulo === 'string' && raiz.titulo.trim() ? raiz.titulo.trim().slice(0, 120) : 'Página inicial';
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
 * As imagens da biblioteca que a página usa (capa do vídeo, imagens dos destaques). A
 * publicação confere no banco que cada uma existe, é imagem e é do órgão.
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
