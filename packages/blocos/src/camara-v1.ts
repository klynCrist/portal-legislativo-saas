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

const texto = (maximo: number, padrao = '') => z.string().trim().max(maximo).catch(padrao).default(padrao);
const quantidade = (padrao: number) => z.number().int().min(1).max(6).catch(padrao).default(padrao);
const simOuNao = (padrao: boolean) => z.boolean().catch(padrao).default(padrao);

const itemDoAcesso = z.object({
  rotulo: z.string().trim().min(1).max(60),
  descricao: z.string().trim().max(120).default(''),
  href: z.string().trim().refine(enderecoDoBloco),
  icone: z.enum(ICONES_DO_ACESSO).catch('documento'),
});

export const ACESSO_RAPIDO_PADRAO: z.input<typeof itemDoAcesso>[] = [
  { href: '/documentos', rotulo: 'Documentos legislativos', descricao: 'Leis, resoluções, projetos e requerimentos.', icone: 'documento' },
  { href: '/transparencia', rotulo: 'Transparência', descricao: 'Receitas, despesas, licitações e pessoal.', icone: 'grafico' },
  { href: '/ouvidoria', rotulo: 'Ouvidoria', descricao: 'Reclamações, denúncias, sugestões e elogios.', icone: 'balao' },
  { href: '/agenda', rotulo: 'Agenda', descricao: 'Sessões, audiências públicas e reuniões de comissões.', icone: 'calendario' },
  { href: '/vereadores', rotulo: 'Vereadores', descricao: 'Composição da Câmara e contatos dos gabinetes.', icone: 'pessoas' },
  { href: '/comissoes', rotulo: 'Comissões', descricao: 'Comissões permanentes e seus membros.', icone: 'grupo' },
];

/** Os blocos, com o nome que o construtor mostra e as propriedades de cada um. */
export const BLOCOS_CAMARA_V1 = {
  Abertura: {
    rotulo: 'Abertura',
    descricao: 'O nome da Câmara, um resumo e, ao lado, os próximos eventos da agenda.',
    esquema: z.object({
      /** Vazio: o primeiro parágrafo do texto "Sobre" do órgão. */
      resumo: texto(400),
      mostrarAgenda: simOuNao(true),
    }),
  },
  AcessoRapido: {
    rotulo: 'Acesso rápido',
    descricao: 'Atalhos em blocos para o que o cidadão mais procura.',
    esquema: z.object({
      titulo: texto(80, 'Acesso rápido'),
      // Item com defeito sai da lista; sem nenhum item bom, volta a lista padrão.
      itens: z
        .array(z.unknown())
        .catch([])
        .default([])
        .transform((itens) => itens.flatMap((item) => itemDoAcesso.safeParse(item).data ?? []).slice(0, 8))
        .transform((itens) => (itens.length > 0 ? itens : ACESSO_RAPIDO_PADRAO.map((item) => itemDoAcesso.parse(item)))),
    }),
  },
  UltimasNoticias: {
    rotulo: 'Últimas notícias',
    descricao: 'A notícia mais recente em destaque e as seguintes ao lado.',
    esquema: z.object({ titulo: texto(80, 'Últimas notícias'), quantidade: quantidade(3) }),
  },
  Agenda: {
    rotulo: 'Agenda',
    descricao: 'Os próximos eventos: sessões, audiências e reuniões.',
    esquema: z.object({ titulo: texto(80, 'Próximos eventos'), quantidade: quantidade(3) }),
  },
  MesaDiretora: {
    rotulo: 'Mesa Diretora',
    descricao: 'Os membros da Mesa e, ao lado, os contatos de atendimento.',
    esquema: z.object({ titulo: texto(80, 'Mesa Diretora'), comAtendimento: simOuNao(true) }),
  },
  Texto: {
    rotulo: 'Texto',
    descricao: 'Um título e parágrafos de texto (linha em branco separa os parágrafos).',
    esquema: z.object({ titulo: texto(120), texto: texto(5000) }),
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
