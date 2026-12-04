/**
 * Blocos do Template Câmara v1 e a página inicial padrão. Os blocos saem das seções da
 * página inicial: o construtor (Fase 6b) só oferece estes, e a vitrine só desenha estes.
 * Cada propriedade tem limite e valor padrão: dado que não serve vira o padrão, e bloco
 * desconhecido é ignorado (a página não quebra).
 */
import type { NomeDoIcone } from '@portal/ui';
import { z } from 'zod';
import type { DadosDaPagina } from './tipos';

/** Ícones que o acesso rápido oferece (os mesmos desenhos da casca). */
export const ICONES_DO_ACESSO = [
  'documento',
  'grafico',
  'balao',
  'calendario',
  'pessoas',
  'grupo',
  'camara',
  'noticia',
  'escudo',
  'mapa',
  'telefone',
  'email',
  'transmissao',
  'acessibilidade',
  'busca',
  'globo',
] as const satisfies readonly NomeDoIcone[];

/**
 * Endereço de um link de bloco: página do próprio portal ("/agenda") ou endereço https
 * completo. Nada de "//outro.site" (que o navegador lê como outro domínio) nem de
 * "javascript:".
 */
export function enderecoDoBloco(valor: string): boolean {
  if (/^\/(?!\/)[\w\-./?=&#%~]*$/.test(valor)) return true;
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Limites das propriedades: os esquemas, a conferência antes de publicar e os campos do construtor usam os mesmos. */
export const LIMITES_CAMARA_V1 = {
  titulo: 80,
  tituloDoTexto: 120,
  resumo: 400,
  texto: 5000,
  rotulo: 60,
  descricao: 120,
  itensDoAcesso: 8,
  quantidade: { minimo: 1, maximo: 6 },
} as const;

const L = LIMITES_CAMARA_V1;
const texto = (maximo: number, padrao = '') => z.string().trim().max(maximo).catch(padrao).default(padrao);
const quantidade = (padrao: number) => z.number().int().min(L.quantidade.minimo).max(L.quantidade.maximo).catch(padrao).default(padrao);
const simOuNao = (padrao: boolean) => z.boolean().catch(padrao).default(padrao);

const itemDoAcesso = z.object({
  rotulo: z.string().trim().min(1).max(L.rotulo),
  descricao: z.string().trim().max(L.descricao).default(''),
  href: z.string().trim().refine(enderecoDoBloco),
  icone: z.enum(ICONES_DO_ACESSO).catch('documento'),
});

/** Nome de cada ícone no construtor. */
export const NOMES_DOS_ICONES: Record<(typeof ICONES_DO_ACESSO)[number], string> = {
  documento: 'Documento',
  grafico: 'Gráfico',
  balao: 'Balão de conversa',
  calendario: 'Calendário',
  pessoas: 'Pessoas',
  grupo: 'Grupo',
  camara: 'Prédio da Câmara',
  noticia: 'Notícia',
  escudo: 'Escudo',
  mapa: 'Mapa',
  telefone: 'Telefone',
  email: 'E-mail',
  transmissao: 'Transmissão',
  acessibilidade: 'Acessibilidade',
  busca: 'Lupa',
  globo: 'Globo',
};

// --- Conferência antes de publicar ------------------------------------------------
// Os esquemas acima nunca falham (dado com defeito vira o padrão, para a vitrine não
// quebrar). Antes de publicar, o construtor mostra o que a pessoa precisa corrigir em
// vez de trocar em silêncio: título vazio, link inválido, texto grande demais.

type Props = Record<string, unknown>;

function textoDe(props: Props, campo: string): string {
  const valor = props[campo];
  return typeof valor === 'string' ? valor.trim() : '';
}

function conferirTitulo(props: Props, maximo: number, obrigatorio: boolean): string[] {
  const titulo = textoDe(props, 'titulo');
  if (obrigatorio && !titulo) return ['falta o título.'];
  if (titulo.length > maximo) return [`o título passa de ${maximo} caracteres.`];
  return [];
}

function conferirQuantidade(props: Props, coisa: string): string[] {
  const valor = props.quantidade;
  const { minimo, maximo } = L.quantidade;
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= minimo && valor <= maximo
    ? []
    : [`escolha de ${minimo} a ${maximo} ${coisa}.`];
}

function conferirItensDoAcesso(props: Props): string[] {
  const itens = Array.isArray(props.itens) ? props.itens : [];
  if (itens.length === 0) return ['inclua pelo menos um atalho.'];
  const problemas = itens.length > L.itensDoAcesso ? [`no máximo ${L.itensDoAcesso} atalhos.`] : [];
  itens.forEach((item, indice) => {
    const atalho = item && typeof item === 'object' ? (item as Props) : {};
    const rotulo = textoDe(atalho, 'rotulo');
    const href = textoDe(atalho, 'href');
    const posicao = `atalho ${indice + 1}`;
    if (!rotulo) problemas.push(`${posicao}: falta o nome.`);
    else if (rotulo.length > L.rotulo) problemas.push(`${posicao}: o nome passa de ${L.rotulo} caracteres.`);
    if (textoDe(atalho, 'descricao').length > L.descricao) problemas.push(`${posicao}: a descrição passa de ${L.descricao} caracteres.`);
    if (!enderecoDoBloco(href)) {
      problemas.push(`${posicao}: o link precisa ser uma página do portal (como /agenda) ou um endereço https completo.`);
    }
  });
  return problemas;
}

export const ACESSO_RAPIDO_PADRAO: z.input<typeof itemDoAcesso>[] = [
  { href: '/documentos', rotulo: 'Documentos legislativos', descricao: 'Leis, resoluções, projetos e requerimentos.', icone: 'documento' },
  { href: '/transparencia', rotulo: 'Transparência', descricao: 'Receitas, despesas, licitações e pessoal.', icone: 'grafico' },
  { href: '/ouvidoria', rotulo: 'Ouvidoria', descricao: 'Reclamações, denúncias, sugestões e elogios.', icone: 'balao' },
  { href: '/agenda', rotulo: 'Agenda', descricao: 'Sessões, audiências públicas e reuniões de comissões.', icone: 'calendario' },
  { href: '/vereadores', rotulo: 'Vereadores', descricao: 'Composição da Câmara e contatos dos gabinetes.', icone: 'pessoas' },
  { href: '/comissoes', rotulo: 'Comissões', descricao: 'Comissões permanentes e seus membros.', icone: 'grupo' },
];

/**
 * Os blocos, com o nome que o construtor mostra, as propriedades de cada um e a
 * conferência antes de publicar (frases curtas, sem o nome do bloco: a tela junta).
 */
export const BLOCOS_CAMARA_V1 = {
  Abertura: {
    rotulo: 'Abertura',
    descricao: 'O nome da Câmara, um resumo e, ao lado, os próximos eventos da agenda.',
    esquema: z.object({
      /** Vazio: o primeiro parágrafo do texto "Sobre" do órgão. */
      resumo: texto(L.resumo),
      mostrarAgenda: simOuNao(true),
    }),
    conferir: (props: Props): string[] =>
      textoDe(props, 'resumo').length > L.resumo ? [`o resumo passa de ${L.resumo} caracteres.`] : [],
  },
  AcessoRapido: {
    rotulo: 'Acesso rápido',
    descricao: 'Atalhos em blocos para o que o cidadão mais procura.',
    esquema: z.object({
      titulo: texto(L.titulo, 'Acesso rápido'),
      // Item com defeito sai da lista; sem nenhum item bom, volta a lista padrão.
      itens: z
        .array(z.unknown())
        .catch([])
        .default([])
        .transform((itens) => itens.flatMap((item) => itemDoAcesso.safeParse(item).data ?? []).slice(0, L.itensDoAcesso))
        .transform((itens) => (itens.length > 0 ? itens : ACESSO_RAPIDO_PADRAO.map((item) => itemDoAcesso.parse(item)))),
    }),
    conferir: (props: Props): string[] => [...conferirTitulo(props, L.titulo, true), ...conferirItensDoAcesso(props)],
  },
  UltimasNoticias: {
    rotulo: 'Últimas notícias',
    descricao: 'A notícia mais recente em destaque e as seguintes ao lado.',
    esquema: z.object({ titulo: texto(L.titulo, 'Últimas notícias'), quantidade: quantidade(3) }),
    conferir: (props: Props): string[] => [...conferirTitulo(props, L.titulo, true), ...conferirQuantidade(props, 'notícias')],
  },
  Agenda: {
    rotulo: 'Agenda',
    descricao: 'Os próximos eventos: sessões, audiências e reuniões.',
    esquema: z.object({ titulo: texto(L.titulo, 'Próximos eventos'), quantidade: quantidade(3) }),
    conferir: (props: Props): string[] => [...conferirTitulo(props, L.titulo, true), ...conferirQuantidade(props, 'eventos')],
  },
  MesaDiretora: {
    rotulo: 'Mesa Diretora',
    descricao: 'Os membros da Mesa e, ao lado, os contatos de atendimento.',
    esquema: z.object({ titulo: texto(L.titulo, 'Mesa Diretora'), comAtendimento: simOuNao(true) }),
    conferir: (props: Props): string[] => conferirTitulo(props, L.titulo, true),
  },
  Texto: {
    rotulo: 'Texto',
    descricao: 'Um título e parágrafos de texto (linha em branco separa os parágrafos).',
    esquema: z.object({ titulo: texto(L.tituloDoTexto), texto: texto(L.texto) }),
    conferir: (props: Props): string[] => {
      const corpo = textoDe(props, 'texto');
      return [
        ...conferirTitulo(props, L.tituloDoTexto, false),
        ...(corpo ? [] : ['o texto está vazio. Escreva o texto ou remova o bloco.']),
        ...(corpo.length > L.texto ? [`o texto passa de ${L.texto} caracteres.`] : []),
      ];
    },
  },
} as const;

export type TipoDeBloco = keyof typeof BLOCOS_CAMARA_V1;
export type PropsDoBloco<T extends TipoDeBloco> = z.output<(typeof BLOCOS_CAMARA_V1)[T]['esquema']>;

/** Página inicial que todo órgão recebe na implantação (e que vale até ele ter a sua). */
export const PAGINA_INICIAL_CAMARA_V1: DadosDaPagina = {
  root: { props: { titulo: 'Página inicial' } },
  content: [
    { type: 'Abertura', props: { id: 'abertura', resumo: '', mostrarAgenda: true } },
    { type: 'AcessoRapido', props: { id: 'acesso-rapido', titulo: 'Acesso rápido', itens: ACESSO_RAPIDO_PADRAO } },
    { type: 'UltimasNoticias', props: { id: 'ultimas-noticias', titulo: 'Últimas notícias', quantidade: 3 } },
    { type: 'MesaDiretora', props: { id: 'mesa-diretora', titulo: 'Mesa Diretora', comAtendimento: true } },
  ],
};
