/**
 * Blocos do Template Câmara v1 e a página inicial padrão. Os blocos saem das seções da
 * página inicial: o construtor (Fase 6b) só oferece estes, e a vitrine só desenha estes.
 * Cada propriedade tem limite e valor padrão: dado que não serve vira o padrão, e bloco
 * desconhecido é ignorado (a página não quebra).
 */
import type { NomeDoIcone } from '@portal/ui';
import { textoSemMarcacao } from '@portal/ui/texto-do-editor';
import { z } from 'zod';
import { dentroDoBrasil, ehChaveDeArquivo, idDoYoutube, lerCoordenadas } from './midia';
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
  /** Descrição de imagem para quem não enxerga (eMAG). */
  descricaoDaImagem: 200,
  /** Texto de apoio do vídeo e dos destaques. */
  textoCurto: 300,
  itensDosDestaques: 4,
  /** Endereço do vídeo e do link. */
  endereco: 300,
  enderecoPostal: 200,
  /** O número em destaque ("42", "5.000", "98%", "R$ 1,2 mi"). */
  numero: 24,
  itensDosNumeros: 6,
  /** Etiqueta curta do destaque ("PNTP 2026"). */
  etiqueta: 30,
  rotuloDoBotao: 40,
} as const;

/**
 * Fundo da abertura: a cor da Câmara lisa, em gradiente ou em gradiente com os arcos do
 * plenário. O gradiente e os arcos só se afastam da cor do texto: o contraste nunca piora.
 */
export const FUNDOS_DA_ABERTURA = ['solido', 'gradiente', 'padrao'] as const;
export const NOMES_DOS_FUNDOS_DA_ABERTURA: Record<(typeof FUNDOS_DA_ABERTURA)[number], string> = {
  solido: 'Sólido',
  gradiente: 'Gradiente',
  padrao: 'Padrão geométrico (arcos do plenário)',
};

/** Como as últimas notícias aparecem. */
export const LAYOUTS_DAS_NOTICIAS = ['bento', 'lista', 'carrossel'] as const;
export const NOMES_DOS_LAYOUTS_DAS_NOTICIAS: Record<(typeof LAYOUTS_DAS_NOTICIAS)[number], string> = {
  bento: 'Grade mista (bento)',
  lista: 'Lista vertical',
  carrossel: 'Carrossel horizontal',
};

/** Fundo da faixa de números: a cor da Câmara (com os arcos) ou o claro das faixas. */
export const FUNDOS_DOS_NUMEROS = ['cor', 'claro'] as const;
export const NOMES_DOS_FUNDOS_DOS_NUMEROS: Record<(typeof FUNDOS_DOS_NUMEROS)[number], string> = {
  cor: 'Cor da Câmara',
  claro: 'Claro',
};

/**
 * Números que o bloco traz ao entrar na página, para a pessoa ver como fica. Não
 * publicam: a conferência pede o número real da Câmara no lugar de cada um.
 */
export const AVISO_DO_EXEMPLO = 'Exemplo: troque pelo número da Câmara';
export const NUMEROS_DE_EXEMPLO = [
  { numero: '48', rotulo: 'Sessões realizadas', descricao: AVISO_DO_EXEMPLO },
  { numero: '126', rotulo: 'Projetos votados', descricao: AVISO_DO_EXEMPLO },
  { numero: '5.000', rotulo: 'Atendimentos ao cidadão', descricao: AVISO_DO_EXEMPLO },
] as const;

const L = LIMITES_CAMARA_V1;
const texto = (maximo: number, padrao = '') => z.string().trim().max(maximo).catch(padrao).default(padrao);
/**
 * Texto rico (HTML do editor): o limite da propriedade é folgado, porque a formatação
 * ocupa espaço; o limite do texto em si é conferido ao publicar.
 */
const textoRico = (maximo: number) => z.string().trim().max(maximo * 8).catch('').default('');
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

/** Imagem opcional com a descrição obrigatória quando há imagem (eMAG). */
function conferirImagemOpcional(props: Props, campo: string, campoDaDescricao: string, nome: string): string[] {
  const chave = props[campo];
  if (!chave) return [];
  if (!ehChaveDeArquivo(chave)) return [`escolha ${nome} de novo.`];
  const descricao = textoDe(props, campoDaDescricao);
  if (!descricao) return [`descreva ${nome} para quem não enxerga (eMAG).`];
  if (descricao.length > L.descricaoDaImagem) return [`a descrição d${nome} passa de ${L.descricaoDaImagem} caracteres.`];
  return [];
}

function conferirDestaques(props: Props): string[] {
  const itens = Array.isArray(props.itens) ? props.itens : [];
  if (itens.length === 0) return ['inclua pelo menos um destaque.'];
  const problemas = itens.length > L.itensDosDestaques ? [`no máximo ${L.itensDosDestaques} destaques.`] : [];
  itens.forEach((item, indice) => {
    const destaque = item && typeof item === 'object' ? (item as Props) : {};
    const posicao = `destaque ${indice + 1}`;
    if (!ehChaveDeArquivo(destaque.imagem)) problemas.push(`${posicao}: escolha a imagem.`);
    const descricao = textoDe(destaque, 'descricao');
    if (!descricao) problemas.push(`${posicao}: descreva a imagem para quem não enxerga (eMAG).`);
    else if (descricao.length > L.descricaoDaImagem) problemas.push(`${posicao}: a descrição da imagem passa de ${L.descricaoDaImagem} caracteres.`);
    const titulo = textoDe(destaque, 'titulo');
    if (!titulo) problemas.push(`${posicao}: falta o título.`);
    else if (titulo.length > L.titulo) problemas.push(`${posicao}: o título passa de ${L.titulo} caracteres.`);
    if (textoDe(destaque, 'etiqueta').length > L.etiqueta) problemas.push(`${posicao}: a etiqueta passa de ${L.etiqueta} caracteres.`);
    if (textoDe(destaque, 'texto').length > L.textoCurto) problemas.push(`${posicao}: o texto passa de ${L.textoCurto} caracteres.`);
    const href = textoDe(destaque, 'href');
    if (href.length > L.endereco) problemas.push(`${posicao}: o link passa de ${L.endereco} caracteres.`);
    else if (href && !enderecoDoBloco(href)) {
      problemas.push(`${posicao}: o link precisa ser uma página do portal (como /agenda) ou um endereço https completo.`);
    }
  });
  return problemas;
}

/**
 * Um número de exemplo que ficou como veio: o aviso continua na descrição. Só o aviso conta
 * (e não o par número e nome), porque uma Câmara pode ter tido mesmo 48 sessões no ano.
 */
function ehNumeroDeExemplo(descricao: string): boolean {
  return descricao === AVISO_DO_EXEMPLO;
}

function conferirNumeros(props: Props): string[] {
  const itens = Array.isArray(props.itens) ? props.itens : [];
  if (itens.length === 0) return ['inclua pelo menos um número.'];
  const problemas = itens.length > L.itensDosNumeros ? [`no máximo ${L.itensDosNumeros} números.`] : [];
  itens.forEach((item, indice) => {
    const dados = item && typeof item === 'object' ? (item as Props) : {};
    const posicao = `número ${indice + 1}`;
    const numero = textoDe(dados, 'numero');
    const rotulo = textoDe(dados, 'rotulo');
    const descricao = textoDe(dados, 'descricao');
    if (!numero) problemas.push(`${posicao}: falta o número.`);
    else if (numero.length > L.numero) problemas.push(`${posicao}: o número passa de ${L.numero} caracteres.`);
    else if (!/\d/.test(numero)) problemas.push(`${posicao}: escreva o número com algarismos (como 42, 5.000 ou 98%).`);
    if (!rotulo) problemas.push(`${posicao}: falta dizer o que o número conta.`);
    else if (rotulo.length > L.rotulo) problemas.push(`${posicao}: o nome passa de ${L.rotulo} caracteres.`);
    if (descricao.length > L.descricao) problemas.push(`${posicao}: a descrição passa de ${L.descricao} caracteres.`);
    if (ehNumeroDeExemplo(descricao)) {
      problemas.push(`${posicao}: ainda é o exemplo. Troque pelo número real da Câmara e apague o aviso da descrição (ou remova o número).`);
    }
  });
  return problemas;
}

/** Botão do banner: texto e link andam juntos (ou nenhum dos dois). */
function conferirBotao(props: Props): string[] {
  const botao = textoDe(props, 'botao');
  const link = textoDe(props, 'link');
  if (!botao && !link) return [];
  const problemas: string[] = [];
  if (!botao) problemas.push('falta o texto do botão (ou apague o link).');
  else if (botao.length > L.rotuloDoBotao) problemas.push(`o texto do botão passa de ${L.rotuloDoBotao} caracteres.`);
  if (!link) problemas.push('falta o link do botão (ou apague o texto do botão).');
  else if (link.length > L.endereco) problemas.push(`o link do botão passa de ${L.endereco} caracteres.`);
  else if (!enderecoDoBloco(link)) problemas.push('o link do botão precisa ser uma página do portal (como /agenda) ou um endereço https completo.');
  return problemas;
}

/** Chave de imagem: o que não é chave de arquivo vira "sem imagem". */
const chaveDeImagem = z
  .string()
  .trim()
  .catch('')
  .default('')
  .transform((valor) => (ehChaveDeArquivo(valor) ? valor : ''));

/** Link opcional de bloco: o que não é endereço aceito (ou passa do limite) vira "sem link". */
const linkOpcional = z
  .string()
  .trim()
  .catch('')
  .default('')
  .transform((valor) => (valor && valor.length <= L.endereco && enderecoDoBloco(valor) ? valor : ''));

const itemDosDestaques = z.object({
  imagem: z.string().trim().refine(ehChaveDeArquivo),
  descricao: z.string().trim().min(1).max(L.descricaoDaImagem),
  titulo: z.string().trim().min(1).max(L.titulo),
  etiqueta: texto(L.etiqueta),
  texto: z.string().trim().max(L.textoCurto).catch('').default(''),
  href: linkOpcional,
});

const itemDosNumeros = z.object({
  numero: z
    .string()
    .trim()
    .min(1)
    .max(L.numero)
    .refine((valor) => /\d/.test(valor)),
  rotulo: z.string().trim().min(1).max(L.rotulo),
  descricao: texto(L.descricao),
});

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
    descricao: 'O nome da Câmara, um resumo e, ao lado, os próximos eventos da agenda, num cartão que pode flutuar sobre a curva da faixa.',
    esquema: z.object({
      /** Vazio: o primeiro parágrafo do texto "Sobre" do órgão. */
      resumo: texto(L.resumo),
      mostrarAgenda: simOuNao(true),
      fundo: z.enum(FUNDOS_DA_ABERTURA).catch('padrao').default('padrao'),
      /** O cartão dos próximos eventos sai da faixa colorida e invade o branco de baixo. */
      cartaoFlutuante: simOuNao(true),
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
    descricao: 'As notícias mais recentes, em grade mista (a principal maior), lista vertical ou carrossel.',
    esquema: z.object({
      titulo: texto(L.titulo, 'Últimas notícias'),
      quantidade: quantidade(5),
      layout: z.enum(LAYOUTS_DAS_NOTICIAS).catch('bento').default('bento'),
    }),
    conferir: (props: Props): string[] => [...conferirTitulo(props, L.titulo, true), ...conferirQuantidade(props, 'notícias')],
  },
  Agenda: {
    rotulo: 'Agenda',
    descricao: 'Os próximos eventos: sessões, audiências e reuniões.',
    esquema: z.object({ titulo: texto(L.titulo, 'Próximos eventos'), quantidade: quantidade(3) }),
    conferir: (props: Props): string[] => [...conferirTitulo(props, L.titulo, true), ...conferirQuantidade(props, 'eventos')],
  },
  Numeros: {
    rotulo: 'Números',
    descricao: 'De 1 a 6 números da Câmara em destaque (sessões, projetos, atendimentos), com contagem ao aparecer na tela.',
    esquema: z.object({
      /** Opcional: sem título, a faixa mostra só os números. */
      titulo: texto(L.titulo, 'A Câmara em números'),
      fundo: z.enum(FUNDOS_DOS_NUMEROS).catch('cor').default('cor'),
      // Número com defeito (sem algarismo, sem nome) sai; sem nenhum, o bloco não aparece.
      itens: z
        .array(z.unknown())
        .catch([])
        .default([])
        .transform((itens) => itens.flatMap((item) => itemDosNumeros.safeParse(item).data ?? []).slice(0, L.itensDosNumeros)),
    }),
    conferir: (props: Props): string[] => [...conferirTitulo(props, L.titulo, false), ...conferirNumeros(props)],
  },
  MesaDiretora: {
    rotulo: 'Mesa Diretora',
    descricao: 'Os membros da Mesa e, ao lado, os contatos de atendimento.',
    esquema: z.object({ titulo: texto(L.titulo, 'Mesa Diretora'), comAtendimento: simOuNao(true) }),
    conferir: (props: Props): string[] => conferirTitulo(props, L.titulo, true),
  },
  Destaques: {
    rotulo: 'Destaques',
    descricao: 'De 1 a 4 cartões com imagem, título e link, lado a lado.',
    esquema: z.object({
      titulo: texto(L.titulo, 'Destaques'),
      // Destaque com defeito (sem imagem, sem descrição) sai; sem nenhum, o bloco não aparece.
      itens: z
        .array(z.unknown())
        .catch([])
        .default([])
        .transform((itens) => itens.flatMap((item) => itemDosDestaques.safeParse(item).data ?? []).slice(0, L.itensDosDestaques)),
    }),
    conferir: (props: Props): string[] => [...conferirTitulo(props, L.titulo, true), ...conferirDestaques(props)],
  },
  Banner: {
    rotulo: 'Banner de campanha',
    descricao: 'Uma chamada de impacto: imagem de fundo escurecida (ou a cor da Câmara), título, texto e um botão.',
    esquema: z.object({
      titulo: texto(L.titulo, 'Campanha'),
      texto: texto(L.textoCurto),
      /** Imagem da biblioteca no fundo; vazia, a cor da Câmara com os arcos do plenário. */
      imagem: chaveDeImagem,
      descricaoDaImagem: texto(L.descricaoDaImagem),
      botao: texto(L.rotuloDoBotao),
      link: linkOpcional,
    }),
    conferir: (props: Props): string[] => [
      ...conferirTitulo(props, L.titulo, true),
      ...(textoDe(props, 'texto').length > L.textoCurto ? [`o texto passa de ${L.textoCurto} caracteres.`] : []),
      ...conferirImagemOpcional(props, 'imagem', 'descricaoDaImagem', 'a imagem'),
      ...conferirBotao(props),
    ],
  },
  Video: {
    rotulo: 'Vídeo',
    descricao: 'Um vídeo do YouTube, que só carrega quando o cidadão clica para assistir.',
    esquema: z.object({
      titulo: texto(L.titulo, 'Vídeo em destaque'),
      url: texto(L.endereco),
      texto: texto(L.textoCurto),
      /** Imagem da biblioteca mostrada antes do clique; vazia, um cartão com o título. */
      capa: chaveDeImagem,
      descricaoDaCapa: texto(L.descricaoDaImagem),
    }),
    conferir: (props: Props): string[] => [
      ...conferirTitulo(props, L.titulo, true),
      ...(idDoYoutube(textoDe(props, 'url')) ? [] : ['o endereço precisa ser de um vídeo do YouTube (como https://www.youtube.com/watch?v=…).']),
      ...(textoDe(props, 'texto').length > L.textoCurto ? [`o texto passa de ${L.textoCurto} caracteres.`] : []),
      ...conferirImagemOpcional(props, 'capa', 'descricaoDaCapa', 'a capa'),
    ],
  },
  Mapa: {
    rotulo: 'Mapa',
    descricao: 'A Câmara no Google Maps, com o endereço e como chegar (o mapa carrega quando o cidadão clica).',
    esquema: z.object({
      titulo: texto(L.titulo, 'Como chegar'),
      /** Vazio: o endereço cadastrado nos dados do órgão. O mapa procura este endereço. */
      endereco: texto(L.enderecoPostal),
      /** Opcional, "-15.6467, -56.1326": marca o ponto exato em vez de procurar o endereço. */
      coordenadas: texto(60),
    }),
    conferir: (props: Props): string[] => {
      const digitadas = textoDe(props, 'coordenadas');
      const coordenadas = digitadas ? lerCoordenadas(digitadas) : null;
      return [
        ...conferirTitulo(props, L.titulo, true),
        ...(!digitadas
          ? []
          : !coordenadas
            ? ['as coordenadas não foram entendidas: use latitude e longitude (como -15.6467, -56.1326) ou deixe vazio para o mapa procurar o endereço.']
            : dentroDoBrasil(coordenadas)
              ? []
              : ['as coordenadas ficam fora do Brasil: confira se a latitude (o primeiro número) e a longitude não estão trocadas.']),
        ...(textoDe(props, 'endereco').length > L.enderecoPostal ? [`o endereço passa de ${L.enderecoPostal} caracteres.`] : []),
      ];
    },
  },
  Texto: {
    rotulo: 'Texto',
    descricao: 'Um título e um texto com subtítulos, listas, citação e links.',
    esquema: z.object({ titulo: texto(L.tituloDoTexto), texto: textoRico(L.texto) }),
    /** Propriedades em texto rico: o painel limpa o HTML ao publicar. */
    textoRico: ['texto'],
    conferir: (props: Props): string[] => {
      const corpo = textoSemMarcacao(textoDe(props, 'texto'));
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
    { type: 'Abertura', props: { id: 'abertura', resumo: '', mostrarAgenda: true, fundo: 'padrao', cartaoFlutuante: true } },
    { type: 'AcessoRapido', props: { id: 'acesso-rapido', titulo: 'Acesso rápido', itens: ACESSO_RAPIDO_PADRAO } },
    { type: 'UltimasNoticias', props: { id: 'ultimas-noticias', titulo: 'Últimas notícias', quantidade: 5, layout: 'bento' } },
    { type: 'MesaDiretora', props: { id: 'mesa-diretora', titulo: 'Mesa Diretora', comAtendimento: true } },
  ],
};

/** As propriedades em texto rico de um bloco (o painel limpa o HTML delas ao publicar). */
export function camposDeTextoRico(tipo: TipoDeBloco): readonly string[] {
  const definicao = BLOCOS_CAMARA_V1[tipo];
  return 'textoRico' in definicao ? definicao.textoRico : [];
}
