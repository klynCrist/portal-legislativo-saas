/**
 * Conteúdo fictício das Câmaras de teste: notícias, vereadores, mesa e comissões.
 * Nomes e partidos inventados de propósito. Pode rodar de novo (upsert por slug).
 */
import type { FuncaoComissao, PrismaClient } from '../src/generated/prisma/client';

const DIA = 24 * 60 * 60 * 1000;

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
  /** Dias atrás; negativo = agendada para o futuro. */
  diasAtras?: number;
  rascunho?: boolean;
}

export interface ConteudoDeExemplo {
  municipio: string;
  vereadores: { nome: string; partido: string }[];
  /** Índice do vereador (na lista acima) e cargo. */
  mesa: { vereador: number; cargo: string }[];
  comissoes: { nome: string; descricao: string; membros: { vereador: number; funcao: FuncaoComissao }[] }[];
  noticias: NoticiaDeExemplo[];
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
      conteudo: noticia.paragrafos.join('\n\n'),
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
}

const COMISSOES_PADRAO = [
  { nome: 'Constituição, Justiça e Redação', descricao: 'Analisa a legalidade e a redação dos projetos.' },
  { nome: 'Finanças e Orçamento', descricao: 'Acompanha o orçamento e as contas do município.' },
  { nome: 'Educação, Saúde e Assistência Social', descricao: 'Trata das políticas sociais do município.' },
];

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
  noticias: noticiasDe('Teste'),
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
};
