/**
 * Conteúdo fictício das Câmaras de teste: notícias, vereadores, mesa, comissões,
 * agenda, documentos legislativos e transparência. Nomes, números e endereços
 * inventados de propósito (links em domínios `.test`, que não existem). Pode rodar
 * de novo: upsert por slug, por número ou por id fixo. As datas da agenda são
 * relativas ao dia em que o seed roda.
 */
import type { CategoriaTransparencia, FuncaoComissao, PrismaClient } from '../src/generated/prisma/client';

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
/** As duas Câmaras de exemplo ficam em MT (UTC-4, sem horário de verão). */
const FUSO_MT_HORAS = -4;

/** Instante de "hoje + `dias`, às `hora`:`minuto`" no horário de MT. */
function horarioDeMT(dias: number, hora: number, minuto = 0): Date {
  const agoraEmMT = new Date(Date.now() + FUSO_MT_HORAS * HORA);
  return new Date(
    Date.UTC(agoraEmMT.getUTCFullYear(), agoraEmMT.getUTCMonth(), agoraEmMT.getUTCDate() + dias, hora - FUSO_MT_HORAS, minuto),
  );
}

/** Dia da semana de hoje em MT (0 = domingo). */
function diaDaSemanaEmMT(): number {
  return new Date(Date.now() + FUSO_MT_HORAS * HORA).getUTCDay();
}

/** `dias` a partir de hoje, empurrado para segunda-feira quando cai no fim de semana. */
function emDiaUtil(dias: number): number {
  const diaDaSemana = (((diaDaSemanaEmMT() + dias) % 7) + 7) % 7;
  return dias + (diaDaSemana === 6 ? 2 : diaDaSemana === 0 ? 1 : 0);
}

function slug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

interface NoticiaDeExemplo {
  titulo: string;
  categoria: 'Institucional' | 'Sessões';
  resumo: string;
  paragrafos: string[];
  /** Texto rico (HTML do editor do painel), no lugar dos parágrafos. */
  html?: string;
  /** Dias atrás; negativo = agendada para o futuro. */
  diasAtras?: number;
  rascunho?: boolean;
}

interface EventoDeExemplo {
  titulo: string;
  tipo: string;
  /** Dias a partir de hoje (negativo = já aconteceu), no horário de MT. */
  dias: number;
  hora: number;
  minuto?: number;
  duracaoHoras?: number;
  /** Para eventos de vários dias: o último dia, contado a partir de hoje. */
  ateODia?: number;
  local?: string;
  descricao?: string;
  rascunho?: boolean;
}

interface DocumentoDeExemplo {
  tipo: string;
  numero: number;
  ano: number;
  ementa: string;
  /** AAAA-MM-DD */
  data: string;
  autoria?: string;
  situacao?: string;
  /** Tamanho do PDF em KB; sem isso, o documento fica sem arquivo. */
  pdfKb?: number;
  rascunho?: boolean;
}

interface ItemDeTransparenciaDeExemplo {
  categoria: CategoriaTransparencia;
  titulo: string;
  descricao?: string;
  /** Caminho no portal externo fictício do órgão, ou URL completa. */
  caminho: string;
  /** Arquivo: tamanho em KB, período e data de publicação (AAAA-MM-DD). */
  arquivo?: { kb: number; referencia: string; data: string };
  rascunho?: boolean;
}

export interface ConteudoDeExemplo {
  municipio: string;
  vereadores: { nome: string; partido: string }[];
  /** Índice do vereador (na lista acima) e cargo. */
  mesa: { vereador: number; cargo: string }[];
  comissoes: { nome: string; descricao: string; membros: { vereador: number; funcao: FuncaoComissao }[] }[];
  noticias: NoticiaDeExemplo[];
  /** Sessões ordinárias semanais (dia da semana: 0 = domingo), de 4 semanas atrás a 4 semanas à frente. */
  sessoes: { diaDaSemana: number; hora: number };
  eventos: EventoDeExemplo[];
  tiposDeDocumento: string[];
  documentos: DocumentoDeExemplo[];
  transparencia: ItemDeTransparenciaDeExemplo[];
}

export async function semearConteudo(plataforma: PrismaClient, orgaoId: string, conteudo: ConteudoDeExemplo) {
  const categorias = new Map<string, string>();
  for (const [ordem, nome] of ['Institucional', 'Sessões'].entries()) {
    const categoria = await plataforma.categoriaNoticia.upsert({
      where: { orgaoId_slug: { orgaoId, slug: slug(nome) } },
      create: { orgaoId, nome, slug: slug(nome), ordem },
      update: { nome, ordem },
    });
    categorias.set(nome, categoria.id);
  }

  const agora = Date.now();
  for (const noticia of conteudo.noticias) {
    const dados = {
      titulo: noticia.titulo,
      resumo: noticia.resumo,
      conteudo: noticia.html ?? noticia.paragrafos.join('\n\n'),
      autor: 'Assessoria de Comunicação',
      status: noticia.rascunho ? ('RASCUNHO' as const) : ('PUBLICADA' as const),
      publicadaEm: noticia.rascunho ? null : new Date(agora - (noticia.diasAtras ?? 0) * DIA),
      categoriaId: categorias.get(noticia.categoria) ?? null,
    };
    await plataforma.noticia.upsert({
      where: { orgaoId_slug: { orgaoId, slug: slug(noticia.titulo) } },
      create: { orgaoId, slug: slug(noticia.titulo), ...dados },
      update: dados,
    });
  }

  const vereadores = [];
  for (const [ordem, v] of conteudo.vereadores.entries()) {
    const dados = {
      nome: v.nome,
      partido: v.partido,
      ordem,
      email: `${slug(v.nome)}@camara-${slug(conteudo.municipio)}.test`,
      gabinete: `Gabinete ${ordem + 1}`,
      biografia: `${v.nome} está no primeiro mandato como vereador(a) de ${conteudo.municipio}.\n\nAntes do mandato, atuou em associações de bairro e conselhos municipais.`,
    };
    vereadores.push(
      await plataforma.vereador.upsert({
        where: { orgaoId_slug: { orgaoId, slug: slug(v.nome) } },
        create: { orgaoId, slug: slug(v.nome), ...dados },
        update: dados,
      }),
    );
  }

  for (const [ordem, membro] of conteudo.mesa.entries()) {
    const vereadorId = vereadores[membro.vereador]?.id;
    if (!vereadorId) continue;
    const dados = { cargo: membro.cargo, mandato: 'Biênio 2025–2026', ordem };
    await plataforma.membroMesaDiretora.upsert({
      where: { vereadorId },
      create: { orgaoId, vereadorId, ...dados },
      update: dados,
    });
  }

  for (const [ordem, c] of conteudo.comissoes.entries()) {
    const comissao = await plataforma.comissao.upsert({
      where: { orgaoId_slug: { orgaoId, slug: slug(c.nome) } },
      create: { orgaoId, nome: c.nome, slug: slug(c.nome), descricao: c.descricao, ordem },
      update: { nome: c.nome, descricao: c.descricao, ordem },
    });
    for (const [ordemDoMembro, membro] of c.membros.entries()) {
      const vereadorId = vereadores[membro.vereador]?.id;
      if (!vereadorId) continue;
      await plataforma.membroComissao.upsert({
        where: { comissaoId_vereadorId: { comissaoId: comissao.id, vereadorId } },
        create: { orgaoId, comissaoId: comissao.id, vereadorId, funcao: membro.funcao, ordem: ordemDoMembro },
        update: { funcao: membro.funcao, ordem: ordemDoMembro },
      });
    }
  }

  await semearAgenda(plataforma, orgaoId, conteudo);
  await semearDocumentos(plataforma, orgaoId, conteudo);
  await semearTransparencia(plataforma, orgaoId, conteudo);
}

async function semearAgenda(plataforma: PrismaClient, orgaoId: string, conteudo: ConteudoDeExemplo) {
  const transmissao = `https://transmissao.camara-${slug(conteudo.municipio)}.test/ao-vivo`;
  const deslocamento = conteudo.sessoes.diaDaSemana - diaDaSemanaEmMT();

  for (let semana = -4; semana <= 4; semana++) {
    const dados = {
      titulo: 'Sessão Ordinária',
      tipo: 'Sessão Ordinária',
      descricao: 'Sessão aberta ao público. A pauta fica disponível na Secretaria Legislativa um dia antes.',
      inicio: horarioDeMT(deslocamento + semana * 7, conteudo.sessoes.hora),
      fim: horarioDeMT(deslocamento + semana * 7, conteudo.sessoes.hora + 3),
      local: 'Plenário da Câmara',
      linkTransmissao: transmissao,
      publicado: true,
    };
    const id = `${orgaoId}-sessao-${semana}`;
    await plataforma.evento.upsert({ where: { id }, create: { id, orgaoId, ...dados }, update: dados });
  }

  for (const evento of conteudo.eventos) {
    const dias = emDiaUtil(evento.dias);
    const inicio = horarioDeMT(dias, evento.hora, evento.minuto);
    const fim =
      evento.ateODia !== undefined
        ? horarioDeMT(evento.ateODia + dias - evento.dias, 18)
        : evento.duracaoHoras
          ? new Date(inicio.getTime() + evento.duracaoHoras * HORA)
          : null;
    const dados = {
      titulo: evento.titulo,
      tipo: evento.tipo,
      descricao: evento.descricao ?? null,
      inicio,
      fim,
      local: evento.local ?? 'Plenário da Câmara',
      publicado: !evento.rascunho,
    };
    const id = `${orgaoId}-evento-${slug(evento.titulo)}`;
    await plataforma.evento.upsert({ where: { id }, create: { id, orgaoId, ...dados }, update: dados });
  }
}

async function semearDocumentos(plataforma: PrismaClient, orgaoId: string, conteudo: ConteudoDeExemplo) {
  const tipos = new Map<string, string>();
  for (const [ordem, nome] of conteudo.tiposDeDocumento.entries()) {
    const tipo = await plataforma.tipoDocumento.upsert({
      where: { orgaoId_slug: { orgaoId, slug: slug(nome) } },
      create: { orgaoId, nome, slug: slug(nome), ordem },
      update: { nome, ordem },
    });
    tipos.set(nome, tipo.id);
  }

  const arquivos = `https://arquivos.camara-${slug(conteudo.municipio)}.test`;
  for (const documento of conteudo.documentos) {
    const tipoId = tipos.get(documento.tipo);
    if (!tipoId) throw new Error(`Tipo de documento sem cadastro no seed: ${documento.tipo}`);
    const dados = {
      ementa: documento.ementa,
      data: new Date(documento.data),
      autoria: documento.autoria ?? null,
      situacao: documento.situacao ?? null,
      arquivoUrl: documento.pdfKb ? `${arquivos}/${slug(documento.tipo)}-${documento.numero}-${documento.ano}.pdf` : null,
      arquivoFormato: documento.pdfKb ? 'PDF' : null,
      arquivoBytes: documento.pdfKb ? documento.pdfKb * 1024 : null,
      publicado: !documento.rascunho,
    };
    await plataforma.documentoLegislativo.upsert({
      where: { orgaoId_tipoId_ano_numero: { orgaoId, tipoId, ano: documento.ano, numero: documento.numero } },
      create: { orgaoId, tipoId, ano: documento.ano, numero: documento.numero, ...dados },
      update: dados,
    });
  }
}

async function semearTransparencia(plataforma: PrismaClient, orgaoId: string, conteudo: ConteudoDeExemplo) {
  const portal = `https://transparencia.camara-${slug(conteudo.municipio)}.test`;
  for (const [ordem, item] of conteudo.transparencia.entries()) {
    const dados = {
      categoria: item.categoria,
      titulo: item.titulo,
      descricao: item.descricao ?? null,
      url: item.caminho.startsWith('https://') ? item.caminho : `${portal}${item.caminho}`,
      formato: item.arquivo ? 'PDF' : null,
      bytes: item.arquivo ? item.arquivo.kb * 1024 : null,
      referencia: item.arquivo?.referencia ?? null,
      data: item.arquivo ? new Date(item.arquivo.data) : null,
      ordem,
      publicado: !item.rascunho,
    };
    const id = `${orgaoId}-transparencia-${slug(`${item.titulo} ${item.arquivo?.referencia ?? ''}`)}`;
    await plataforma.itemTransparencia.upsert({ where: { id }, create: { id, orgaoId, ...dados }, update: dados });
  }
}

const COMISSOES_PADRAO = [
  { nome: 'Constituição, Justiça e Redação', descricao: 'Analisa a legalidade e a redação dos projetos.' },
  { nome: 'Finanças e Orçamento', descricao: 'Acompanha o orçamento e as contas do município.' },
  { nome: 'Educação, Saúde e Assistência Social', descricao: 'Trata das políticas sociais do município.' },
];

/** Notícia com formatação (Fase 6e): subtítulos, listas, citação e links, para ver e testar o texto rico. */
const NOTICIA_COM_FORMATACAO: NoticiaDeExemplo = {
  titulo: 'Como acompanhar as sessões da Câmara',
  categoria: 'Institucional',
  diasAtras: 0,
  resumo: 'As sessões são abertas ao público, transmitidas pela internet e ficam registradas depois.',
  paragrafos: [],
  html:
    '<p>As sessões ordinárias da Câmara são <strong>abertas ao público</strong> e transmitidas ao vivo pela internet.</p>' +
    '<h2>Onde assistir</h2>' +
    '<ul><li><p>No plenário, às terças-feiras, às 9h.</p></li><li><p>Ao vivo pela internet: o endereço da transmissão fica na <a href="/agenda">agenda</a>.</p></li></ul>' +
    '<h3>Depois da sessão</h3>' +
    '<ol><li><p>A pauta e as atas ficam em <a href="/documentos">documentos</a>.</p></li><li><p>As votações aparecem nas notícias da semana.</p></li></ol>' +
    '<blockquote><p><em>O plenário é a casa do cidadão: participe.</em></p></blockquote>' +
    '<p>Para conhecer o processo legislativo, veja o <a href="https://legislativo.exemplo.test/processo">guia do processo legislativo</a>.</p>',
};

function noticiasDe(municipio: string): NoticiaDeExemplo[] {
  return [
    {
      titulo: `Câmara de ${municipio} aprova ampliação do horário das unidades de saúde`,
      categoria: 'Sessões',
      diasAtras: 1,
      resumo: 'Projeto aprovado em sessão ordinária estende o atendimento até as 21h em três unidades.',
      paragrafos: [
        'O plenário aprovou, em sessão ordinária, o projeto que amplia o horário de atendimento de três unidades básicas de saúde, que passam a funcionar até as 21h.',
        'A proposta segue agora para sanção do prefeito. A Câmara vai acompanhar a implantação do novo horário.',
      ],
    },
    {
      titulo: `Audiência pública vai discutir o plano diretor de ${municipio}`,
      categoria: 'Institucional',
      diasAtras: 4,
      resumo: 'A população pode participar presencialmente ou enviar sugestões pela Ouvidoria.',
      paragrafos: [
        'A Câmara realiza na próxima semana uma audiência pública sobre a revisão do plano diretor, que define as regras de ocupação do município.',
        'A participação é aberta a toda a população. As contribuições recebidas serão encaminhadas à comissão responsável.',
      ],
    },
    {
      titulo: 'Vereadores visitam as obras da nova escola municipal',
      categoria: 'Institucional',
      diasAtras: 8,
      resumo: 'Comissão de Educação acompanhou o andamento da obra, prevista para o próximo semestre.',
      paragrafos: [
        'Membros da Comissão de Educação visitaram as obras da nova escola municipal, que terá capacidade para 600 alunos.',
        'Os vereadores conferiram o cronograma com a equipe técnica e vão pedir informações sobre os próximos repasses.',
      ],
    },
    {
      titulo: 'Sessão solene homenageia professores da rede municipal',
      categoria: 'Sessões',
      diasAtras: 15,
      resumo: 'Vinte profissionais receberam moção de aplauso pelo trabalho em sala de aula.',
      paragrafos: [
        'Em sessão solene, a Câmara homenageou vinte professores da rede municipal com moções de aplauso.',
        'A cerimônia reuniu familiares, alunos e representantes das escolas.',
      ],
    },
    {
      titulo: 'Câmara lança portal com recursos de acessibilidade',
      categoria: 'Institucional',
      diasAtras: 20,
      resumo: 'O novo portal tem tradução para Libras, alto contraste e ajuste do tamanho da fonte.',
      paragrafos: [
        'O novo portal da Câmara segue o Modelo de Acessibilidade em Governo Eletrônico (eMAG), com atalhos de teclado, alto contraste e ajuste da fonte.',
        'O tradutor VLibras permite acompanhar o conteúdo em Língua Brasileira de Sinais.',
      ],
    },
    {
      titulo: 'Pauta da próxima sessão (rascunho)',
      categoria: 'Sessões',
      rascunho: true,
      resumo: 'Este rascunho não deve aparecer na vitrine.',
      paragrafos: ['Rascunho de teste.'],
    },
    {
      titulo: 'Resultado da votação do orçamento (agendada)',
      categoria: 'Sessões',
      diasAtras: -2,
      resumo: 'Esta notícia está agendada para o futuro e não deve aparecer ainda.',
      paragrafos: ['Notícia agendada de teste.'],
    },
  ];
}

function eventosDe(municipio: string): EventoDeExemplo[] {
  return [
    {
      titulo: 'Reunião da Comissão de Finanças e Orçamento',
      tipo: 'Reunião de Comissão',
      dias: 2,
      hora: 14,
      duracaoHoras: 2,
      local: 'Sala das Comissões',
      descricao: 'Análise do projeto da Lei Orçamentária Anual.',
    },
    {
      titulo: 'Audiência Pública: revisão do Plano Diretor',
      tipo: 'Audiência Pública',
      dias: 6,
      hora: 19,
      duracaoHoras: 2,
      descricao: `Apresentação da proposta de revisão do Plano Diretor de ${municipio}, com espaço para perguntas e sugestões da população.`,
    },
    {
      titulo: 'Semana Municipal da Acessibilidade',
      tipo: 'Evento',
      dias: 10,
      ateODia: 14,
      hora: 8,
      local: 'Hall da Câmara',
      descricao: 'Exposição e rodas de conversa sobre inclusão, com intérprete de Libras.',
    },
    {
      titulo: 'Visita técnica às obras da nova escola',
      tipo: 'Agenda externa',
      dias: -8,
      hora: 9,
      duracaoHoras: 3,
      local: 'Bairro Jardim Novo',
      descricao: 'A Comissão de Educação acompanha o andamento da obra.',
    },
    {
      titulo: 'Sessão Solene: homenagem aos professores',
      tipo: 'Sessão Solene',
      dias: -15,
      hora: 19,
      duracaoHoras: 2,
      descricao: 'Entrega de moções de aplauso a profissionais da rede municipal de ensino.',
    },
    { titulo: 'Reunião interna (não publicada)', tipo: 'Reunião', dias: 3, hora: 10, rascunho: true },
  ];
}

const TRANSPARENCIA_PADRAO: ItemDeTransparenciaDeExemplo[] = [
  {
    categoria: 'RECEITAS_E_DESPESAS',
    titulo: 'Receitas e despesas',
    descricao: 'Execução orçamentária: repasses do duodécimo, empenhos, liquidações e pagamentos.',
    caminho: '/execucao-orcamentaria',
  },
  {
    categoria: 'LICITACOES_E_CONTRATOS',
    titulo: 'Licitações e contratos',
    descricao: 'Editais, dispensas, contratos e aditivos.',
    caminho: '/licitacoes',
  },
  {
    categoria: 'LICITACOES_E_CONTRATOS',
    titulo: 'Portal Nacional de Contratações Públicas (PNCP)',
    descricao: 'Publicações obrigatórias da Lei 14.133/2021.',
    caminho: 'https://pncp.gov.br',
  },
  {
    categoria: 'PESSOAL',
    titulo: 'Folha de pagamento',
    descricao: 'Remuneração individualizada de vereadores e servidores.',
    caminho: '/folha-de-pagamento',
  },
  {
    categoria: 'PESSOAL',
    titulo: 'Diárias e passagens',
    descricao: 'Concessões e prestações de contas de viagens a serviço.',
    caminho: '/diarias',
  },
  {
    categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS',
    titulo: 'Relatório de Gestão Fiscal (RGF)',
    caminho: '/arquivos/rgf-2026-2.pdf',
    arquivo: { kb: 348, referencia: '2º quadrimestre de 2026', data: '2026-09-28' },
  },
  {
    categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS',
    titulo: 'Relatório de Gestão Fiscal (RGF)',
    caminho: '/arquivos/rgf-2026-1.pdf',
    arquivo: { kb: 331, referencia: '1º quadrimestre de 2026', data: '2026-05-29' },
  },
  {
    categoria: 'PLANEJAMENTO_E_PRESTACAO_DE_CONTAS',
    titulo: 'Prestação de contas anual',
    caminho: '/arquivos/prestacao-de-contas-2025.pdf',
    arquivo: { kb: 1228, referencia: 'Exercício de 2025', data: '2026-03-31' },
  },
  {
    categoria: 'OUTRAS',
    titulo: 'Relatório interno (não publicado)',
    caminho: '/arquivos/rascunho.pdf',
    arquivo: { kb: 10, referencia: 'Rascunho', data: '2026-11-01' },
    rascunho: true,
  },
];

export const CONTEUDO_TESTE: ConteudoDeExemplo = {
  municipio: 'Teste',
  vereadores: [
    { nome: 'Ana Souza', partido: 'Partido A' },
    { nome: 'Bruno Lima', partido: 'Partido B' },
    { nome: 'Carla Mendes', partido: 'Partido A' },
    { nome: 'Diego Rocha', partido: 'Partido C' },
    { nome: 'Elisa Martins', partido: 'Partido B' },
    { nome: 'Fábio Costa', partido: 'Partido C' },
    { nome: 'Gabriela Alves', partido: 'Partido A' },
    { nome: 'Henrique Dias', partido: 'Partido B' },
    { nome: 'Isabel Nunes', partido: 'Partido C' },
  ],
  mesa: [
    { vereador: 0, cargo: 'Presidente' },
    { vereador: 3, cargo: 'Vice-Presidente' },
    { vereador: 4, cargo: '1º Secretário' },
  ],
  comissoes: COMISSOES_PADRAO.map((c, i) => ({
    ...c,
    membros: [
      { vereador: (i * 3) % 9, funcao: 'PRESIDENTE' as const },
      { vereador: (i * 3 + 1) % 9, funcao: 'RELATOR' as const },
      { vereador: (i * 3 + 2) % 9, funcao: 'MEMBRO' as const },
    ],
  })),
  noticias: [NOTICIA_COM_FORMATACAO, ...noticiasDe('Teste')],
  sessoes: { diaDaSemana: 2, hora: 9 },
  eventos: eventosDe('Teste'),
  tiposDeDocumento: [
    'Lei Ordinária',
    'Lei Complementar',
    'Resolução',
    'Decreto Legislativo',
    'Projeto de Lei',
    'Requerimento',
    'Indicação',
    'Moção',
  ],
  documentos: [
    {
      tipo: 'Lei Ordinária',
      numero: 1245,
      ano: 2026,
      ementa: 'Institui a Semana Municipal da Acessibilidade e dá outras providências.',
      data: '2026-09-10',
      autoria: 'Ver. Ana Souza',
      situacao: 'Sancionada',
      pdfKb: 182,
    },
    {
      tipo: 'Lei Ordinária',
      numero: 1244,
      ano: 2026,
      ementa: 'Dispõe sobre a ampliação do horário de funcionamento das unidades básicas de saúde.',
      data: '2026-08-20',
      autoria: 'Poder Executivo',
      situacao: 'Sancionada',
      pdfKb: 240,
    },
    {
      tipo: 'Lei Ordinária',
      numero: 1230,
      ano: 2025,
      ementa: 'Estima a receita e fixa a despesa do Município para o exercício de 2026 (Lei Orçamentária Anual).',
      data: '2025-12-18',
      autoria: 'Poder Executivo',
      situacao: 'Sancionada',
      pdfKb: 2310,
    },
    {
      tipo: 'Lei Complementar',
      numero: 45,
      ano: 2026,
      ementa: 'Altera dispositivos do Código Tributário Municipal.',
      data: '2026-06-05',
      autoria: 'Poder Executivo',
      situacao: 'Sancionada',
      pdfKb: 410,
    },
    {
      tipo: 'Resolução',
      numero: 12,
      ano: 2026,
      ementa: 'Dispõe sobre a transmissão das sessões plenárias pela internet.',
      data: '2026-04-14',
      autoria: 'Mesa Diretora',
      situacao: 'Promulgada',
      pdfKb: 96,
    },
    {
      tipo: 'Decreto Legislativo',
      numero: 3,
      ano: 2026,
      ementa: 'Concede título de cidadania honorária a professores da rede municipal de ensino.',
      data: '2026-10-01',
      autoria: 'Ver. Bruno Lima',
      situacao: 'Promulgado',
      pdfKb: 88,
    },
    {
      tipo: 'Projeto de Lei',
      numero: 92,
      ano: 2026,
      ementa: 'Cria o programa municipal de hortas comunitárias.',
      data: '2026-11-05',
      autoria: 'Ver. Carla Mendes',
      situacao: 'Em tramitação',
      pdfKb: 120,
    },
    {
      tipo: 'Projeto de Lei',
      numero: 87,
      ano: 2026,
      ementa: 'Dispõe sobre a revisão do Plano Diretor do Município.',
      data: '2026-10-20',
      autoria: 'Poder Executivo',
      situacao: 'Em tramitação',
      pdfKb: 1540,
    },
    {
      tipo: 'Requerimento',
      numero: 154,
      ano: 2026,
      ementa: 'Solicita ao Poder Executivo o cronograma das obras da nova escola municipal.',
      data: '2026-11-10',
      autoria: 'Comissão de Educação, Saúde e Assistência Social',
      situacao: 'Aprovado',
    },
    {
      tipo: 'Requerimento',
      numero: 150,
      ano: 2026,
      ementa: 'Solicita informações sobre o fornecimento da merenda escolar.',
      data: '2026-10-28',
      autoria: 'Ver. Diego Rocha',
      situacao: 'Aprovado',
    },
    {
      tipo: 'Indicação',
      numero: 310,
      ano: 2026,
      ementa: 'Indica a instalação de iluminação pública na Rua das Flores.',
      data: '2026-11-03',
      autoria: 'Ver. Elisa Martins',
      situacao: 'Encaminhada ao Executivo',
    },
    {
      tipo: 'Moção',
      numero: 21,
      ano: 2026,
      ementa: 'Moção de aplauso aos professores homenageados em sessão solene.',
      data: '2026-10-15',
      autoria: 'Mesa Diretora',
      situacao: 'Aprovada',
    },
    {
      tipo: 'Projeto de Lei',
      numero: 95,
      ano: 2026,
      ementa: 'Projeto em elaboração (não publicado).',
      data: '2026-11-18',
      rascunho: true,
    },
  ],
  transparencia: TRANSPARENCIA_PADRAO,
};

export const CONTEUDO_EXEMPLO: ConteudoDeExemplo = {
  municipio: 'Exemplo',
  vereadores: [
    { nome: 'João Pereira', partido: 'Partido B' },
    { nome: 'Karina Ribeiro', partido: 'Partido A' },
    { nome: 'Lucas Ferreira', partido: 'Partido C' },
    { nome: 'Marina Gomes', partido: 'Partido A' },
    { nome: 'Nelson Araújo', partido: 'Partido B' },
    { nome: 'Olívia Barros', partido: 'Partido C' },
    { nome: 'Paulo Teixeira', partido: 'Partido A' },
  ],
  mesa: [
    { vereador: 1, cargo: 'Presidente' },
    { vereador: 0, cargo: 'Vice-Presidente' },
    { vereador: 5, cargo: '1º Secretário' },
    { vereador: 2, cargo: '2º Secretário' },
  ],
  comissoes: COMISSOES_PADRAO.slice(0, 2).map((c, i) => ({
    ...c,
    membros: [
      { vereador: (i * 3) % 7, funcao: 'PRESIDENTE' as const },
      { vereador: (i * 3 + 1) % 7, funcao: 'VICE_PRESIDENTE' as const },
      { vereador: (i * 3 + 2) % 7, funcao: 'MEMBRO' as const },
    ],
  })),
  noticias: noticiasDe('Exemplo').slice(1),
  sessoes: { diaDaSemana: 4, hora: 18 },
  eventos: eventosDe('Exemplo').filter((evento) => evento.tipo !== 'Agenda externa'),
  tiposDeDocumento: ['Lei Ordinária', 'Resolução', 'Projeto de Lei', 'Requerimento', 'Indicação'],
  documentos: [
    {
      tipo: 'Lei Ordinária',
      numero: 3010,
      ano: 2026,
      ementa: 'Institui o Dia Municipal do Voluntariado.',
      data: '2026-10-08',
      autoria: 'Ver. Karina Ribeiro',
      situacao: 'Sancionada',
      pdfKb: 140,
    },
    {
      tipo: 'Lei Ordinária',
      numero: 3002,
      ano: 2026,
      ementa: 'Autoriza o Poder Executivo a firmar convênio para a reforma do mercado municipal.',
      data: '2026-07-22',
      autoria: 'Poder Executivo',
      situacao: 'Sancionada',
      pdfKb: 210,
    },
    {
      tipo: 'Resolução',
      numero: 5,
      ano: 2026,
      ementa: 'Cria a Escola do Legislativo da Câmara Municipal de Exemplo.',
      data: '2026-05-12',
      autoria: 'Mesa Diretora',
      situacao: 'Promulgada',
      pdfKb: 95,
    },
    {
      tipo: 'Projeto de Lei',
      numero: 41,
      ano: 2026,
      ementa: 'Dispõe sobre a coleta seletiva nos prédios públicos municipais.',
      data: '2026-11-12',
      autoria: 'Ver. Lucas Ferreira',
      situacao: 'Em tramitação',
    },
    {
      tipo: 'Requerimento',
      numero: 40,
      ano: 2026,
      ementa: 'Solicita a instalação de faixa de pedestres na Avenida Central.',
      data: '2026-11-06',
      autoria: 'Ver. Marina Gomes',
      situacao: 'Aprovado',
    },
    {
      tipo: 'Indicação',
      numero: 77,
      ano: 2026,
      ementa: 'Indica a poda de árvores na Praça da Matriz.',
      data: '2026-11-04',
      autoria: 'Ver. Nelson Araújo',
      situacao: 'Encaminhada ao Executivo',
    },
  ],
  transparencia: TRANSPARENCIA_PADRAO.filter((item) => !item.caminho.includes('rgf-2026-1') && !item.rascunho),
};
