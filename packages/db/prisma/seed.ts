/**
 * Dados de desenvolvimento: dois órgãos fictícios, com identidades diferentes.
 * Pode rodar de novo: cria o que falta e atualiza a identidade dos dois.
 * Endereços locais: http://camara-teste.localhost:3001 e http://camara-exemplo.localhost:3001
 * Com `SEED_ORGAO_BLOQUEADO=sim` (o teste de acessibilidade liga), também uma Câmara com o
 * contrato bloqueado: http://camara-bloqueada.localhost:3001 (Fase 7a).
 * A Câmara de Teste tem uma página própria: http://camara-teste.localhost:3001/historia-da-camara (Fase 8a),
 * que entra no grupo "A Câmara" do menu dela (Fase 8b; o menu só é gravado quando o seed cria o órgão).
 */
import { ACESSO_RAPIDO_PADRAO, type DadosDaPagina, problemasDaPagina, textoDaPagina, tituloDaPagina } from '@portal/blocos';
import { type DadosDoOrgao, implantarOrgao, obterPrismaPlataforma, PAGINA_INICIAL } from '../src';
import type { Prisma } from '../src/generated/prisma/client';
import { type MenuDoPortal, paginasProntas, problemasDoMenu } from '../src/menu';
import { CONTEUDO_EXEMPLO, CONTEUDO_TESTE, type ConteudoDeExemplo, semearConteudo } from './seed-conteudo';

interface OrgaoDeTeste {
  orgao: DadosDoOrgao & { id: string };
  identidade: Prisma.OrgaoConfigUpdateInput;
  conteudo: ConteudoDeExemplo;
  /**
   * Página inicial própria, publicada só quando o seed cria o órgão (o banco do teste de
   * acessibilidade é sempre novo; num banco que já tem o órgão, a página dele fica como está).
   */
  paginaInicial?: DadosDaPagina;
  /** Páginas próprias publicadas (Fase 8a), criadas quando faltam: a que já existe fica como está. */
  paginasProprias?: { endereco: string; dados: DadosDaPagina }[];
  /**
   * Menu do cabeçalho (Fase 8b), gravado só quando o seed cria o órgão (o órgão que já
   * existe fica com o menu dele). As páginas próprias entram pelo endereço.
   */
  menu?: (idDaPagina: (endereco: string) => string) => MenuDoPortal;
}

/** Menu da Câmara de Teste: o padrão, com a página "História da Câmara" no grupo "A Câmara". */
const MENU_DA_CAMARA_DE_TESTE = (idDaPagina: (endereco: string) => string): MenuDoPortal => ({
  itens: [
    { id: 'inicio', tipo: 'pagina', href: '/' },
    {
      id: 'a-camara',
      tipo: 'grupo',
      rotulo: 'A Câmara',
      itens: [
        { id: 'sobre', tipo: 'pagina', href: '/sobre' },
        { id: 'historia', tipo: 'propria', paginaId: idDaPagina('historia-da-camara') },
        { id: 'vereadores', tipo: 'pagina', href: '/vereadores' },
        { id: 'mesa-diretora', tipo: 'pagina', href: '/mesa-diretora' },
        { id: 'comissoes', tipo: 'pagina', href: '/comissoes' },
      ],
    },
    { id: 'noticias', tipo: 'pagina', href: '/noticias' },
    { id: 'agenda', tipo: 'pagina', href: '/agenda' },
    { id: 'documentos', tipo: 'pagina', href: '/documentos' },
    { id: 'transparencia', tipo: 'pagina', href: '/transparencia' },
    {
      id: 'atendimento',
      tipo: 'grupo',
      rotulo: 'Atendimento',
      itens: [
        { id: 'ouvidoria', tipo: 'pagina', href: '/ouvidoria' },
        { id: 'e-sic', tipo: 'pagina', href: '/e-sic' },
      ],
    },
  ],
});

/**
 * Página da Câmara de Exemplo com os blocos e as opções que a página padrão não usa
 * (fundo em gradiente, cartão dentro da faixa, números, carrossel, banner): o teste de
 * acessibilidade confere a vitrine com eles. A Câmara de Teste fica com a padrão.
 */
const PAGINA_DE_VITRINE_EXEMPLO: DadosDaPagina = {
  root: { props: { titulo: 'Página inicial' } },
  content: [
    { type: 'Abertura', props: { id: 'abertura', resumo: '', mostrarAgenda: true, fundo: 'gradiente', cartaoFlutuante: false } },
    {
      type: 'Numeros',
      props: {
        id: 'numeros',
        titulo: 'A Câmara em números',
        fundo: 'cor',
        itens: [
          { numero: '38', rotulo: 'Sessões ordinárias', descricao: 'em 2026' },
          { numero: '112', rotulo: 'Projetos votados', descricao: 'em 2026' },
          { numero: '1.250', rotulo: 'Manifestações na Ouvidoria', descricao: 'desde 2025' },
          { numero: '97%', rotulo: 'Pedidos de informação respondidos no prazo', descricao: '' },
        ],
      },
    },
    { type: 'UltimasNoticias', props: { id: 'ultimas-noticias', titulo: 'Últimas notícias', quantidade: 6, layout: 'carrossel' } },
    { type: 'AcessoRapido', props: { id: 'acesso-rapido', titulo: 'Acesso rápido', itens: ACESSO_RAPIDO_PADRAO } },
    {
      type: 'Banner',
      props: {
        id: 'banner',
        titulo: 'Audiência pública do orçamento',
        texto: 'Diga onde o município deve investir em 2027. As sugestões chegam à Comissão de Finanças.',
        imagem: '',
        descricaoDaImagem: '',
        botao: 'Envie sua sugestão',
        link: '/ouvidoria',
      },
    },
    { type: 'Agenda', props: { id: 'agenda', titulo: 'Próximos eventos', quantidade: 3 } },
  ],
};

/**
 * Página própria da Câmara de Teste (Fase 8a), em /historia-da-camara: o teste de
 * acessibilidade confere o cabeçalho com o título e os blocos embaixo dele.
 */
const PAGINA_HISTORIA_TESTE: DadosDaPagina = {
  root: { props: { titulo: 'História da Câmara' } },
  content: [
    {
      type: 'Texto',
      props: {
        id: 'fundacao',
        titulo: 'Fundação',
        texto:
          '<p>A Câmara Municipal de Teste foi instalada junto com o município, com sete vereadores eleitos para a primeira legislatura.</p><p>As primeiras sessões aconteceram numa sala emprestada da escola estadual, até a construção da sede própria.</p>',
      },
    },
    {
      type: 'Texto',
      props: {
        id: 'sede',
        titulo: 'A sede',
        texto:
          '<p>O prédio atual fica na Rua das Flores e reúne:</p><ul><li>o plenário, aberto ao público nas sessões;</li><li>os gabinetes dos vereadores;</li><li>a sala da Ouvidoria e do Serviço de Informação ao Cidadão.</li></ul>',
      },
    },
    {
      type: 'Banner',
      props: {
        id: 'vereadores',
        titulo: 'Conheça os vereadores',
        texto: 'Veja quem representa o município na legislatura atual e como falar com cada gabinete.',
        imagem: '',
        descricaoDaImagem: '',
        botao: 'Ver os vereadores',
        link: '/vereadores',
      },
    },
  ],
};

// As páginas do seed passam pela mesma conferência da publicação no construtor.
for (const [nome, dados, tipo] of [
  ['de vitrine', PAGINA_DE_VITRINE_EXEMPLO, 'inicial'],
  ['História da Câmara', PAGINA_HISTORIA_TESTE, 'propria'],
] as const) {
  const problemas = problemasDaPagina(dados, tipo);
  if (problemas.length > 0) {
    throw new Error(`A página ${nome} do seed tem problemas: ${problemas.map((p) => `${p.bloco ?? 'página'}: ${p.mensagem}`).join(' ')}`);
  }
}

const ORGAOS: OrgaoDeTeste[] = [
  {
    orgao: {
      id: 'orgao-camara-teste',
      nome: 'Câmara Municipal de Teste',
      slug: 'camara-teste',
      cnpj: '00.000.000/0000-01',
      uf: 'MT',
      municipio: 'Teste',
      status: 'ATIVO',
    },
    identidade: {
      corPrimaria: '#14532d',
      corDestaque: '#ca8a04',
      telefone: '(65) 3000-0001',
      email: 'contato@camara-teste.test',
      endereco: 'Rua das Flores, 100, Centro, Teste/MT',
      horarioAtendimento: 'Segunda a sexta, das 8h às 14h',
      sessoesOrdinarias: 'Terças-feiras, às 9h',
      encarregadoNome: 'Encarregado de Dados (exemplo)',
      encarregadoEmail: 'lgpd@camara-teste.test',
      textoSobre:
        'A Câmara Municipal de Teste é o Poder Legislativo do município. Representa a população, faz as leis municipais e fiscaliza a aplicação dos recursos públicos.\n\nAs sessões ordinárias são abertas ao público e transmitidas pela internet. Os vereadores também recebem a população nos gabinetes, no horário de atendimento.',
    },
    conteudo: CONTEUDO_TESTE,
    paginasProprias: [{ endereco: 'historia-da-camara', dados: PAGINA_HISTORIA_TESTE }],
    menu: MENU_DA_CAMARA_DE_TESTE,
  },
  {
    orgao: {
      id: 'orgao-camara-exemplo',
      nome: 'Câmara Municipal de Exemplo',
      slug: 'camara-exemplo',
      cnpj: '00.000.000/0000-02',
      uf: 'MT',
      municipio: 'Exemplo',
      hosts: ['www.camara-exemplo.test'],
      status: 'ATIVO',
    },
    identidade: {
      corPrimaria: '#7f1d1d',
      corDestaque: '#1d4ed8',
      telefone: '(65) 3000-0002',
      email: 'contato@camara-exemplo.test',
      endereco: 'Avenida Central, 2000, Centro, Exemplo/MT',
      horarioAtendimento: 'Segunda a sexta, das 7h30 às 13h30',
      sessoesOrdinarias: 'Quintas-feiras, às 18h',
      textoSobre:
        'Fundada junto com o município, a Câmara Municipal de Exemplo reúne os vereadores eleitos para legislar e fiscalizar o Executivo.\n\nO plenário recebe as sessões ordinárias semanais e as audiências públicas, e o portal reúne as informações de transparência da Casa.',
    },
    conteudo: CONTEUDO_EXEMPLO,
    paginaInicial: PAGINA_DE_VITRINE_EXEMPLO,
  },
];

/**
 * Câmara com o contrato bloqueado (Fase 7a): a vitrine inteira vira a página de portal
 * indisponível, só com os contatos oficiais. Só com `SEED_ORGAO_BLOQUEADO=sim`, para não
 * aparecer no banco de desenvolvimento de quem não pediu.
 */
const ORGAO_BLOQUEADO: OrgaoDeTeste = {
  orgao: {
    id: 'orgao-camara-bloqueada',
    nome: 'Câmara Municipal de Bloqueio',
    slug: 'camara-bloqueada',
    cnpj: '00.000.000/0000-03',
    uf: 'MT',
    municipio: 'Bloqueio',
    status: 'BLOQUEADO',
  },
  identidade: {
    corPrimaria: '#1e3a8a',
    corDestaque: '#b45309',
    telefone: '(65) 3000-0003',
    email: 'contato@camara-bloqueada.test',
    endereco: 'Praça da Matriz, 1, Centro, Bloqueio/MT',
    horarioAtendimento: 'Segunda a sexta, das 8h às 12h',
  },
  // Uma notícia publicada: o teste de acessibilidade confere que ela não vai na resposta.
  conteudo: {
    municipio: 'Bloqueio',
    vereadores: [],
    mesa: [],
    comissoes: [],
    noticias: [
      {
        titulo: 'Notícia do portal bloqueado',
        categoria: 'Institucional',
        diasAtras: 1,
        resumo: 'Publicada antes do bloqueio: não aparece enquanto o portal estiver fora do ar.',
        paragrafos: ['Texto publicado antes do bloqueio do contrato.'],
      },
    ],
    sessoes: { diaDaSemana: 3, hora: 9 },
    eventos: [],
    tiposDeDocumento: [],
    documentos: [],
    transparencia: [],
  },
};

if (process.env.SEED_ORGAO_BLOQUEADO === 'sim') ORGAOS.push(ORGAO_BLOQUEADO);

const plataforma = obterPrismaPlataforma();

for (const { orgao, identidade, conteudo, paginaInicial, paginasProprias, menu } of ORGAOS) {
  const existe = await plataforma.organization.findUnique({ where: { slug: orgao.slug } });
  if (!existe) await implantarOrgao(plataforma, orgao);
  const orgaoId = existe?.id ?? orgao.id;
  await plataforma.orgaoConfig.update({ where: { orgaoId }, data: identidade });
  await semearConteudo(plataforma, orgaoId, conteudo);
  if (!existe && paginaInicial) {
    await plataforma.pagina.update({
      where: { orgaoId_slug: { orgaoId, slug: PAGINA_INICIAL } },
      data: { publicado: paginaInicial as unknown as Prisma.InputJsonValue },
    });
  }
  for (const { endereco, dados } of paginasProprias ?? []) {
    const ja = await plataforma.pagina.findUnique({ where: { orgaoId_slug: { orgaoId, slug: endereco } }, select: { id: true } });
    if (ja) continue;
    const config = await plataforma.orgaoConfig.findUniqueOrThrow({ where: { orgaoId }, select: { template: true, templateVersao: true } });
    const publicado = dados as unknown as Prisma.InputJsonValue;
    // Como uma publicação do construtor: no ar, com o texto da busca e a primeira versão.
    await plataforma.pagina.create({
      data: {
        orgaoId,
        slug: endereco,
        titulo: tituloDaPagina(dados),
        template: config.template,
        templateVersao: config.templateVersao,
        publicado,
        publicada: true,
        textoBusca: textoDaPagina(dados),
        versoes: { create: { orgaoId, dados: publicado, publicadaPor: 'Dados de desenvolvimento' } },
      },
    });
  }
  if (!existe && menu) {
    const paginas = await plataforma.pagina.findMany({ where: { orgaoId }, select: { id: true, slug: true } });
    const ids = new Map(paginas.map((pagina) => [pagina.slug, pagina.id]));
    const dados = menu((endereco) => {
      const id = ids.get(endereco);
      if (!id) throw new Error(`O menu do seed usa a página /${endereco}, que não existe.`);
      return id;
    });
    // O menu do seed passa pela mesma conferência do painel.
    const problemas = problemasDoMenu(dados, { paginasProntas: paginasProntas('camara', 1), paginasProprias: new Set(ids.values()) });
    if (problemas.length > 0) throw new Error(`O menu do seed tem problemas: ${problemas.join(' ')}`);
    await plataforma.orgaoConfig.update({ where: { orgaoId }, data: { menu: dados as unknown as Prisma.InputJsonValue } });
  }
  console.log(`${existe ? 'atualizado' : 'criado'}: ${orgao.nome} (com notícias, vereadores, mesa, comissões, agenda, documentos e transparência)`);
}

await plataforma.$disconnect();
