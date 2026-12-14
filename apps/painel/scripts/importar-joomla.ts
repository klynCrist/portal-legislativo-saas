/**
 * Importa o conteúdo público de uma Câmara com site em Joomla no modelo da GWS (Garcia Web
 * Sites): notícias no K2, documentos no Edocman (leis e normas, atas, calendário das sessões e
 * as seções do SIC, que vão para a Transparência), vereadores, Mesa, comissões e os contatos do
 * rodapé. Esses sites não têm SAPL. A gravação fica no núcleo (importacao/nucleo.ts).
 *
 *   npm run importar:joomla -- --orgao barao-de-melgaco --portal https://www.baraodemelgaco.mt.leg.br
 *
 * Opções: --so vereadores,mesa,... (veja PARTES; `tamanhos` completa formato e tamanho dos links
 * que ficaram sem; `legendas` aplica as descrições de imagem do complemento), --atualizar,
 * --sem-tamanhos, --documentos-desde AAAA (leis e normas a partir desse ano), --limite N (no
 * máximo N notícias, N normas, N atas e N itens de transparência, os mais recentes) e --pausa MS
 * (intervalo mínimo entre requisições; padrão 300 ms).
 *
 * Cada câmara do modelo põe as páginas num lugar ("/todas-as-noticias", "/imprensa/todas-as-
 * noticias"): os endereços saem do menu da página inicial. Vereadores, Mesa e comissões vêm em
 * fichas ou em cartões e blocos com o link do perfil, conforme a câmara.
 *
 * A listagem do Edocman não traz a data do documento, só a da postagem no site (muitas vezes em
 * lote): o importador baixa cada arquivo e lê a data no texto (.docx sem dependência; PDF com o
 * pdfjs-dist, se estiver instalado ou no caminho de PDFJS_DIST). Sem data legível, o documento
 * fica de fora e vai para o relatório. O que o site não tem de forma estruturada (horário, hora
 * das sessões, encarregado, "Sobre") vem do complemento do órgão (importacao/complementos.ts).
 */
import { parseArgs } from 'node:util';
import { type CategoriaTransparencia, comOrgao, type DadosDoEvento } from '@portal/db';
import { instanteNoFuso } from '@portal/ui';
import { linksDoCorpo, redesDaPagina } from './importacao/html';
import {
  type CategoriaEdocman,
  caminhoNoMenu,
  cartoesDaListaK2,
  contatosDaPagina,
  type DocumentoEdocman,
  enderecoAbsoluto,
  enderecoDoRodape,
  fichasDePessoas,
  type ItemDaListaK2,
  imagemMaiorDoK2,
  itensDaListaK2,
  lerItemK2,
  lerPaginaEdocman,
  linksDeItensK2,
  PERFIL_DE_VEREADOR,
  perfisDoMenu,
  secoesComPerfis,
} from './importacao/joomla';
import { leitorDePdfDisponivel, textoDoArquivo } from './importacao/leitura-de-arquivos';
import {
  anoDaOpcao,
  aplicarLegendas,
  type ComissaoDaFonte,
  completarTamanhos,
  type Contexto,
  criarContexto,
  type DocumentoDaFonte,
  dataCivil,
  enderecoDoSite,
  eventosDoComplemento,
  executarPartes,
  funcaoNaComissao,
  gravarComissoes,
  gravarDadosDoOrgao,
  gravarDocumentos,
  gravarEventos,
  gravarMesa,
  gravarNoticias,
  gravarTransparencia,
  gravarVereadores,
  hostDe,
  type ItemNovo,
  lembrar,
  type MembroDaMesaDaFonte,
  mensagem,
  PARALELO,
  rodar,
  slugDoVereador,
  type VereadorCadastrado,
  vereadoresCadastrados,
} from './importacao/nucleo';
import { baixar, buscarPagina, definirIntervaloEntreRequisicoes, emParalelo } from './importacao/rede';
import {
  categoriaDaSecao,
  dataCivilValida,
  dataDaAta,
  dataDaNorma,
  dataNumericaNoTexto,
  dataPorExtenso,
  ementaDoTexto,
  emailValido,
  lerTituloDeAta,
  lerTituloDeDocumento,
  mesPorNome,
  nomeProprio,
  ordinalFeminino,
  periodoDoTitulo,
  semAcentos,
  siglaDoPartido,
  telefoneFormatado,
  tipoDeSessao,
  tipoNoSingular,
} from './importacao/textos';

const PARTES = ['orgao', 'vereadores', 'mesa', 'comissoes', 'noticias', 'sessoes', 'documentos', 'transparencia', 'tamanhos', 'legendas'] as const;

interface ContextoDoJoomla extends Contexto {
  documentosDesde: number | null;
  /** Quantos itens, no máximo, de cada lista (notícias, normas, atas, transparência). */
  limite: number | null;
}

/** Maior ano escrito num título ("Vereadores do Pleito de 2025 a 2028" → 2028). */
function maiorAno(titulo: string): number {
  return Math.max(0, ...(titulo.match(/\b(?:19|20)\d{2}\b/g) ?? []).map(Number));
}

/** O item mais recente de uma lista (pelo maior ano no título). */
function maisRecente<T extends { titulo: string }>(itens: T[]): T | null {
  return [...itens].sort((a, b) => maiorAno(b.titulo) - maiorAno(a.titulo))[0] ?? null;
}

/** "Biênio 2025/2026", "Biênio de 2025 a 2026" → "Biênio 2025–2026". */
function mandatoDoTitulo(titulo: string): string | null {
  const anos = (titulo.match(/\b(?:19|20)\d{2}\b/g) ?? []).map(Number);
  if (anos.length >= 2) return `Biênio ${anos[0]}–${anos[anos.length - 1]}`;
  return anos[0] ? String(anos[0]) : null;
}

/** Primeiro ano da legislatura municipal em curso (2021, 2025, 2029...). */
function inicioDaLegislaturaAtual(): number {
  const ano = new Date().getFullYear();
  return ano - ((ano - 1) % 4);
}

/** Nome comparável de uma pessoa (sem acento, caixa ou pontuação). */
function chaveDaPessoa(nome: string): string {
  return semAcentos(nome).toLowerCase().replace(/[^a-z]+/g, ' ').trim();
}

// --- Endereços das páginas ----------------------------------------------------

interface Rotas {
  noticias: string;
  vereadores: string;
  mesa: string;
  comissoes: string | null;
  atas: string;
  calendario: string;
  legislacao: string;
  sic: string;
}

/** Onde ficam as páginas desta câmara, pelos links da página inicial (com os endereços de Barão como padrão). */
function rotasDoSite(ctx: ContextoDoJoomla): Promise<Rotas> {
  return lembrar(ctx, 'rotas', async () => {
    const inicio = (await buscarPagina(`${ctx.portal}/`)).html;
    const achar = (padrao: RegExp, padrao2: string | null) => caminhoNoMenu(inicio, padrao, ctx.portal) ?? (padrao2 ? `${ctx.portal}${padrao2}` : null);
    return {
      noticias: achar(/\/todas-as-noticias$/, '/todas-as-noticias') ?? '',
      vereadores: achar(/\/(?:atuais-)?vereadores$/, '/vereadores') ?? '',
      mesa: achar(/\/mesas?-diretoras?$/, '/mesa-diretora') ?? '',
      comissoes: achar(/\/comiss(?:[õo]es|ao|ão)[-_]permanentes?$/i, null),
      atas: achar(/atas-das-sessoes$/, '/sic-atas-e-pautas-das-sessoes') ?? '',
      calendario: achar(/calendario-das-sessoes$/, '/sic-calendario-das-sessoes') ?? '',
      legislacao: achar(/\/sic-legislacao$/, '/sic-legislacao') ?? '',
      sic: achar(/\/sic$/, '/sic') ?? '',
    };
  });
}

// --- Edocman ------------------------------------------------------------------

/** Página do Edocman com todos os documentos (sem a paginação de 20 em 20). */
function paginaEdocman(ctx: Contexto, url: string): Promise<{ categorias: CategoriaEdocman[]; documentos: DocumentoEdocman[] }> {
  return lembrar(ctx, `edocman:${url}`, async () => {
    const endereco = new URL(url);
    endereco.searchParams.set('limit', '0');
    return lerPaginaEdocman((await buscarPagina(endereco.href)).html, ctx.portal);
  });
}

interface DocumentoNaArvore extends DocumentoEdocman {
  /** Títulos das categorias, da raiz até a do documento. */
  caminho: string[];
}

/**
 * Documentos de uma categoria do Edocman e das subcategorias, até `profundidade` níveis. Com
 * `maximo`, para de abrir subcategorias (que vêm da mais nova para a mais antiga) quando já tem
 * essa quantidade, mas devolve cada página inteira: dentro dela a ordem não é a do número, e quem
 * chama escolhe os mais recentes. `pular` deixa subcategorias de fora.
 */
async function documentosDaArvore(
  ctx: Contexto,
  url: string,
  caminho: string[],
  profundidade: number,
  maximo = Number.POSITIVE_INFINITY,
  pular?: RegExp,
): Promise<DocumentoNaArvore[]> {
  const { categorias, documentos } = await paginaEdocman(ctx, url);
  const encontrados: DocumentoNaArvore[] = documentos.map((documento) => ({ ...documento, caminho }));
  if (profundidade > 0) {
    for (const categoria of categorias.filter((item) => item.total > 0 && !pular?.test(semAcentos(item.titulo).toLowerCase()))) {
      if (encontrados.length >= maximo) break;
      try {
        encontrados.push(...(await documentosDaArvore(ctx, categoria.url, [...caminho, categoria.titulo], profundidade - 1, maximo - encontrados.length, pular)));
      } catch (erro) {
        ctx.relatorio.avisar('Categorias de documentos que não abriram no site antigo', `${categoria.titulo} (${mensagem(erro)})`);
      }
    }
  }
  return encontrados;
}

/** Ano da pasta mais próxima com ano no título ("Leis Ordinárias 2026" → 2026). */
function anoDoCaminho(caminho: string[]): number | null {
  for (const titulo of [...caminho].reverse()) {
    const ano = /\b(?:19|20)\d{2}\b/.exec(titulo)?.[0];
    if (ano) return Number(ano);
  }
  return null;
}

/** Baixa o arquivo e devolve o texto; sem texto legível, `null` (com o motivo no relatório). */
async function textoDoDocumento(ctx: Contexto, documento: { titulo: string; download: string }): Promise<string | null> {
  try {
    const { tipo, texto } = await textoDoArquivo(await baixar(documento.download));
    if (texto?.trim()) return texto;
    const motivo =
      tipo === 'pdf'
        ? (await leitorDePdfDisponivel())
          ? 'PDF sem texto (digitalizado)'
          : 'PDF (sem o pdfjs-dist para ler)'
        : tipo === 'docx'
          ? '.docx vazio'
          : 'formato que o importador não lê (ex.: .doc antigo)';
    ctx.relatorio.avisar(`Arquivos sem texto legível: ${motivo}`, documento.titulo);
  } catch (erro) {
    ctx.relatorio.avisar('Arquivos que não puderam ser baixados', `${documento.titulo} (${mensagem(erro)})`);
  }
  return null;
}

// --- Partes -------------------------------------------------------------------

async function importarOrgao(ctx: ContextoDoJoomla): Promise<void> {
  const { html } = await buscarPagina(`${ctx.portal}/`);
  const contatos = contatosDaPagina(html);
  await gravarDadosDoOrgao(ctx, {
    email: contatos.email ? emailValido(contatos.email) : null,
    telefone: contatos.telefone ? telefoneFormatado(contatos.telefone) : null,
    endereco: enderecoDoRodape(html),
    redes: redesDaPagina(html),
  });
}

interface VereadorDoSite {
  /** Como o site mostra (menu ou cartão). */
  nome: string;
  /** Endereço do perfil, quando há: liga o vereador à Mesa e às comissões. */
  perfil: string | null;
  /** Nome completo da ficha (liga às fichas da Mesa). */
  nomeCompleto: string;
  partido: string | null;
  foto: string | null;
}

/**
 * Vereadores atuais. Há dois jeitos no modelo da GWS: cartões do K2 com o link do perfil (o partido
 * vem do perfil) ou um item da legislatura com as fichas (o nome vem do menu de perfis).
 */
function vereadoresDoSite(ctx: ContextoDoJoomla): Promise<{ legislatura: string | null; vereadores: VereadorDoSite[] }> {
  return lembrar(ctx, 'vereadores', async () => {
    const rotas = await rotasDoSite(ctx);
    const pagina = (await buscarPagina(rotas.vereadores)).html;
    const cartoes = cartoesDaListaK2(pagina, ctx.portal).filter((cartao) => PERFIL_DE_VEREADOR.test(new URL(cartao.url).pathname));
    if (cartoes.length > 0) {
      const vereadores: VereadorDoSite[] = [];
      for (const cartao of cartoes) {
        let ficha: ReturnType<typeof fichasDePessoas>[number] | undefined;
        try {
          [ficha] = fichasDePessoas((await buscarPagina(cartao.url)).html, ctx.portal);
        } catch (erro) {
          ctx.relatorio.avisar('Perfis de vereador que não abriram', `${cartao.url} (${mensagem(erro)})`);
        }
        vereadores.push({
          nome: cartao.titulo,
          perfil: cartao.url,
          nomeCompleto: ficha?.nome ?? cartao.titulo,
          partido: ficha?.partido ? siglaDoPartido(ficha.partido) : null,
          foto: cartao.imagem ? imagemMaiorDoK2(cartao.imagem) : (ficha?.foto ?? null),
        });
      }
      return { legislatura: null, vereadores };
    }

    const atual = maisRecente(linksDeItensK2(pagina, ctx.portal));
    if (!atual) throw new Error(`a página ${rotas.vereadores} não tem a lista de vereadores`);
    const fichas = fichasDePessoas((await buscarPagina(atual.url)).html, ctx.portal);
    const doMenu = new Map<string, { nome: string; url: string }>();
    for (const perfil of perfisDoMenu((await buscarPagina(`${ctx.portal}/`)).html, ctx.portal)) {
      try {
        const [ficha] = fichasDePessoas((await buscarPagina(perfil.url)).html, ctx.portal);
        if (ficha) doMenu.set(chaveDaPessoa(ficha.nome), { nome: perfil.nome, url: perfil.url });
      } catch (erro) {
        ctx.relatorio.avisar('Perfis de vereador que não abriram', `${perfil.url} (${mensagem(erro)})`);
      }
    }
    return {
      legislatura: atual.titulo,
      vereadores: fichas.map((ficha) => {
        const menu = doMenu.get(chaveDaPessoa(ficha.nome));
        return {
          nome: menu?.nome ?? nomeProprio(ficha.nomeDeUrna ?? ficha.nome),
          perfil: menu?.url ?? null,
          nomeCompleto: ficha.nome,
          partido: ficha.partido ? siglaDoPartido(ficha.partido) : null,
          foto: ficha.foto,
        };
      }),
    };
  });
}

/** Vereador já cadastrado pelo endereço do perfil ou pelo nome completo da ficha. */
async function localizadorDeVereadores(ctx: ContextoDoJoomla): Promise<(chave: { perfil?: string; nomeCompleto?: string }) => VereadorCadastrado | undefined> {
  const { vereadores } = await vereadoresDoSite(ctx);
  const cadastrados = await vereadoresCadastrados(ctx);
  return ({ perfil, nomeCompleto }) => {
    const doSite = vereadores.find(
      (vereador) =>
        (perfil && vereador.perfil && new URL(vereador.perfil).pathname === new URL(perfil).pathname) ||
        (nomeCompleto && chaveDaPessoa(vereador.nomeCompleto) === chaveDaPessoa(nomeCompleto)),
    );
    return doSite ? cadastrados.get(slugDoVereador(doSite.nome)) : undefined;
  };
}

async function importarVereadores(ctx: ContextoDoJoomla): Promise<void> {
  const { legislatura, vereadores } = await vereadoresDoSite(ctx);
  console.log(`   ${vereadores.length} vereadores${legislatura ? ` (${legislatura})` : ''}`);
  await gravarVereadores(
    ctx,
    vereadores.map((vereador) => ({ nome: vereador.nome, partido: vereador.partido, biografia: null, email: null, telefone: null, foto: vereador.foto, ativo: true })),
  );
  ctx.relatorio.avisar('O site antigo publica a data de nascimento dos vereadores (não importada: o portal não pede esse dado pessoal)');
}

async function importarMesa(ctx: ContextoDoJoomla): Promise<void> {
  const rotas = await rotasDoSite(ctx);
  const pagina = (await buscarPagina(rotas.mesa)).html;
  const localizar = await localizadorDeVereadores(ctx);
  const membros: MembroDaMesaDaFonte[] = [];

  // Blocos com o link do perfil (uma seção por biênio) ou um item do K2 por biênio, com as fichas.
  const secao = maisRecente(secoesComPerfis(pagina, ctx.portal).filter((item) => /mesa/i.test(item.titulo) && item.membros.length > 0));
  if (secao) {
    const mandato = mandatoDoTitulo(secao.titulo);
    for (const membro of secao.membros) {
      const vereador = localizar({ perfil: membro.url });
      if (vereador) membros.push({ vereador, cargo: nomeProprio(membro.cargo ?? 'Membro'), mandato });
      else ctx.relatorio.avisar('Mesa Diretora: membro que não é vereador atual cadastrado', `${membro.cargo ?? ''} ${membro.nome}`.trim());
    }
  } else {
    const bienio = maisRecente(linksDeItensK2(pagina, ctx.portal));
    if (!bienio) {
      ctx.relatorio.avisar(`Mesa Diretora: a página ${rotas.mesa} não tem o biênio`);
      return;
    }
    const mandato = mandatoDoTitulo(bienio.titulo);
    for (const ficha of fichasDePessoas((await buscarPagina(bienio.url)).html, ctx.portal)) {
      const vereador = localizar({ nomeCompleto: ficha.nome });
      if (vereador) membros.push({ vereador, cargo: nomeProprio(ficha.cargo ?? 'Membro'), mandato });
      else ctx.relatorio.avisar('Mesa Diretora: membro sem vereador cadastrado (rode a parte "vereadores" antes)', `${ficha.cargo ?? ''} ${ficha.nome}`.trim());
    }
  }
  await gravarMesa(ctx, membros);
}

async function importarComissoes(ctx: ContextoDoJoomla): Promise<void> {
  const rotas = await rotasDoSite(ctx);
  if (!rotas.comissoes) {
    ctx.relatorio.avisar('O site antigo não tem página de comissões no menu');
    return;
  }
  const pagina = (await buscarPagina(rotas.comissoes)).html;
  const secoes = secoesComPerfis(pagina, ctx.portal).filter((secao) => /comiss/i.test(secao.titulo) && secao.membros.length > 0);
  const anoMaisRecente = Math.max(0, ...secoes.map((secao) => maiorAno(secao.titulo)), ...linksDeItensK2(pagina, ctx.portal).map((item) => maiorAno(item.titulo)));
  if (secoes.length === 0 || anoMaisRecente < inicioDaLegislaturaAtual()) {
    ctx.relatorio.avisar(
      anoMaisRecente ? `Comissões: o site só publica composições até ${anoMaisRecente} (nada da legislatura atual foi importado)` : 'Comissões: o site não publica a composição',
    );
    return;
  }
  const localizar = await localizadorDeVereadores(ctx);
  const comissoes: ComissaoDaFonte[] = secoes
    .filter((secao) => maiorAno(secao.titulo) === anoMaisRecente)
    .map((secao) => {
      const nome = nomeProprio(secao.titulo.replace(/\s*[-–—]\s*bi[êe]nio.*$/i, ''));
      const membros: ComissaoDaFonte['membros'] = [];
      for (const membro of secao.membros) {
        const vereador = localizar({ perfil: membro.url });
        if (!vereador) {
          ctx.relatorio.avisar('Comissões: membro que não é vereador atual cadastrado', `${membro.nome} (${nome})`);
          continue;
        }
        const funcao = funcaoNaComissao(membro.cargo ?? '');
        if (!funcao) ctx.relatorio.avisar(`Comissões: o cargo "${membro.cargo ?? ''}" não existe no portal e ficou como Membro`, `${vereador.nome} (${nome})`);
        membros.push({ vereador, funcao: funcao ?? 'MEMBRO' });
      }
      return { nome, descricao: null, membros };
    });
  await gravarComissoes(ctx, comissoes);
}

async function importarNoticias(ctx: ContextoDoJoomla): Promise<void> {
  const rotas = await rotasDoSite(ctx);
  const maximo = ctx.limite ?? Number.POSITIVE_INFINITY;
  const itens: ItemDaListaK2[] = [];
  const vistos = new Set<string>();
  // A lista vem em páginas (de 12, de 20...): o próximo começo é o total já lido.
  for (let pagina = 0; pagina < 200 && itens.length < maximo; pagina++) {
    const endereco = new URL(rotas.noticias);
    endereco.searchParams.set('start', String(itens.length));
    const novos = itensDaListaK2((await buscarPagina(endereco.href)).html, ctx.portal).filter((item) => !vistos.has(item.url));
    if (novos.length === 0) break;
    for (const item of novos) {
      vistos.add(item.url);
      itens.push(item);
    }
  }
  const escolhidos = itens.slice(0, maximo);
  console.log(`   ${escolhidos.length} notícias${ctx.limite ? ` (limite de ${ctx.limite})` : ''}`);
  const lidas = await emParalelo(escolhidos, PARALELO, async (item) => {
    try {
      return { item, noticia: lerItemK2((await buscarPagina(item.url)).html, ctx.portal) };
    } catch (erro) {
      ctx.relatorio.avisar('Notícias que não abriram', `${item.url} (${mensagem(erro)})`);
      return null;
    }
  });
  await gravarNoticias(
    ctx,
    lidas.flatMap((lida) => {
      if (!lida) return [];
      const quando = lida.noticia.criadoEm;
      return [
        {
          titulo: lida.noticia.titulo || lida.item.titulo,
          resumo: null,
          conteudo: lida.noticia.corpo,
          publicadaEm: quando ? instanteNoFuso(quando.length === 10 ? `${quando}T12:00` : quando, ctx.fuso) : null,
          imagem: lida.noticia.imagem,
          legenda: null,
        },
      ];
    }),
  );
}

/** Data escrita no título ("... 18 de Outubro de 2019" ou "... - 01-06-2026") → "AAAA-MM-DD". */
function dataNoTitulo(titulo: string): string | null {
  const marca = /(\d{1,2})\s*(?:º|°|o)?\s+de\s+([A-Za-zÀ-ÿ]+)\s+de\s+(\d{4})/i.exec(titulo);
  const mes = marca ? mesPorNome(marca[2] ?? '') : 0;
  return (marca && mes ? dataCivilValida(Number(marca[3]), mes, Number(marca[1])) : null) ?? dataNumericaNoTexto(titulo);
}

/** Datas do calendário de sessões (dd/mm/aaaa do ano), sem as marcadas como feriado. */
function datasDoCalendario(texto: string, ano: number): { datas: string[]; feriados: string[] } {
  const datas: string[] = [];
  const feriados: string[] = [];
  const marcas = [...texto.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)];
  for (const [indice, marca] of marcas.entries()) {
    if (Number(marca[3]) !== ano) continue;
    const data = `${marca[3]}-${(marca[2] ?? '').padStart(2, '0')}-${(marca[1] ?? '').padStart(2, '0')}`;
    // A observação ("Feriado") fica na mesma célula da tabela, antes do próximo "|".
    const depois = texto.slice((marca.index ?? 0) + marca[0].length, marcas[indice + 1]?.index ?? texto.length).split('|')[0] ?? '';
    (/feriado/i.test(depois) ? feriados : datas).push(data);
  }
  return { datas: [...new Set(datas)], feriados };
}

/** A categoria das atas: a própria página, se já vem por ano, ou a subcategoria "Atas...". */
async function categoriaDasAtas(ctx: ContextoDoJoomla): Promise<{ url: string; titulo: string } | null> {
  const rotas = await rotasDoSite(ctx);
  const { categorias } = await paginaEdocman(ctx, rotas.atas);
  if (categorias.some((categoria) => /\b(?:19|20)\d{2}\b/.test(categoria.titulo) && /ata/i.test(categoria.titulo))) {
    return { url: rotas.atas, titulo: 'Atas das sessões' };
  }
  const atas = categorias.find((categoria) => /^atas/i.test(semAcentos(categoria.titulo)));
  return atas ? { url: atas.url, titulo: atas.titulo } : null;
}

async function importarSessoes(ctx: ContextoDoJoomla): Promise<void> {
  const rotas = await rotasDoSite(ctx);
  const local = ctx.complemento?.localDasSessoes ?? null;
  const horaPadrao = ctx.complemento?.horaDasSessoes ?? null;
  const { legislatura } = await vereadoresDoSite(ctx).catch(() => ({ legislatura: null }));
  const inicioDaLegislatura = legislatura ? Math.min(...(legislatura.match(/\b(?:19|20)\d{2}\b/g) ?? []).map(Number)) : inicioDaLegislaturaAtual();

  // 1) Atas: documentos e sessões que aconteceram (da legislatura atual), com a data e a hora lidas.
  const raiz = await categoriaDasAtas(ctx);
  const atas = raiz ? (await documentosDaArvore(ctx, raiz.url, [raiz.titulo], 1, ctx.limite ?? undefined)).slice(0, ctx.limite ?? undefined) : [];
  console.log(`   ${atas.length} atas${ctx.limite ? ` (limite de ${ctx.limite})` : ''}`);
  const documentos: DocumentoDaFonte[] = [];
  const eventos: DadosDoEvento[] = [];
  const diasComSessao = new Set<string>();
  // A data no título ("... 18 de Outubro de 2019") dispensa baixar o arquivo (há atas digitalizadas, sem texto).
  const lidas = await emParalelo(atas, PARALELO, async (ata) => {
    // Ano da data no título diferente do da pasta ("18-05-2025" entre as atas de 2026, que são todas
    // de segunda-feira, como 18/05/2026) é erro de digitação: vale o ano da pasta, como nas normas.
    const anoDaPasta = anoDoCaminho(ata.caminho);
    const titulada = dataNoTitulo(ata.titulo);
    const noTitulo =
      titulada && anoDaPasta && !titulada.startsWith(String(anoDaPasta))
        ? dataCivilValida(anoDaPasta, Number(titulada.slice(5, 7)), Number(titulada.slice(8, 10)))
        : titulada;
    if (titulada && noTitulo !== titulada) ctx.relatorio.avisar('Atas com o ano da data no título diferente do da pasta (valeu o ano da pasta)', ata.titulo);
    if (noTitulo) {
      const texto = horaPadrao ? null : await textoDoDocumento(ctx, ata);
      return { ata, quando: { data: noTitulo, hora: texto ? (dataDaAta(texto)?.hora ?? null) : null }, comTexto: true };
    }
    const texto = await textoDoDocumento(ctx, ata);
    return { ata, quando: texto ? dataDaAta(texto) : null, comTexto: texto !== null };
  });
  for (const { ata, quando, comTexto } of lidas) {
    const titulo = lerTituloDeAta(ata.titulo);
    const tipo = tipoDeSessao(ata.titulo) ?? 'Ordinária';
    if (!titulo || !quando) {
      if (comTexto) ctx.relatorio.avisar(titulo ? 'Atas sem data legível no título nem no texto (não importadas)' : 'Atas sem número no título (não importadas)', ata.titulo);
      continue;
    }
    const ano = titulo.ano ?? Number(quando.data.slice(0, 4));
    const nome = `${ordinalFeminino(titulo.numero)} Sessão ${tipo}`;
    documentos.push({
      tipo: `Ata de Sessão ${tipo}`,
      numero: titulo.numero,
      ano,
      ementa: `Ata da ${nome}, realizada em ${dataPorExtenso(quando.data)}.`,
      data: quando.data,
      autoria: null,
      situacao: null,
      url: ata.download,
      rotulo: ata.titulo,
    });
    const hora = quando.hora ?? horaPadrao;
    const inicio = hora ? instanteNoFuso(`${quando.data}T${hora}`, ctx.fuso) : null;
    if (!hora) ctx.relatorio.avisar('Atas sem hora da sessão (sem evento na agenda; informe horaDasSessoes no complemento)', ata.titulo);
    if (Number(quando.data.slice(0, 4)) >= inicioDaLegislatura && inicio) {
      eventos.push({ titulo: nome, tipo: `Sessão ${tipo}`, descricao: null, inicio, fim: null, local, linkTransmissao: null, publicado: true });
      diasComSessao.add(`${tipo}|${quando.data}`);
    }
  }

  // 2) Calendário das sessões ordinárias do ano: as sessões marcadas que ainda não têm ata publicada.
  const ano = new Date().getFullYear();
  const calendario = await paginaEdocman(ctx, rotas.calendario);
  const pastaDoAno = calendario.categorias.find((categoria) => categoria.total > 0 && categoria.titulo.includes(String(ano)));
  const documentoDoCalendario = pastaDoAno ? (await paginaEdocman(ctx, pastaDoAno.url)).documentos[0] : calendario.documentos[0];
  const textoDoCalendario = documentoDoCalendario ? await textoDoDocumento(ctx, documentoDoCalendario) : null;
  if (!textoDoCalendario) {
    ctx.relatorio.avisar(`Sem calendário das sessões de ${ano} no site antigo (a página existe, mas está vazia ou ilegível)`);
  } else if (!horaPadrao) {
    ctx.relatorio.avisar('Calendário das sessões sem hora: informe horaDasSessoes no complemento para criar as sessões marcadas');
  } else {
    const { datas, feriados } = datasDoCalendario(textoDoCalendario, ano);
    for (const data of feriados) ctx.relatorio.avisar('Sessões do calendário marcadas como feriado (não criadas)', data);
    for (const data of datas.filter((dia) => !diasComSessao.has(`Ordinária|${dia}`))) {
      const inicio = instanteNoFuso(`${data}T${horaPadrao}`, ctx.fuso);
      if (!inicio) continue;
      eventos.push({
        titulo: 'Sessão Ordinária',
        tipo: 'Sessão Ordinária',
        descricao: `Sessão marcada no calendário das sessões ordinárias de ${ano}.`,
        inicio,
        fim: null,
        local,
        linkTransmissao: null,
        publicado: true,
      });
    }
  }
  await gravarEventos(ctx, 'Agenda (sessões)', [...eventos, ...eventosDoComplemento(ctx, local)]);
  await gravarDocumentos(ctx, 'Atas das sessões', documentos);
}

/** Coleções do Edocman sem numeração própria (regimento, lei orgânica...) e correspondência: ficam de fora. */
const COLECAO_SEM_NUMERO = /regimento|organica|acesso a informa|ouvidoria|tributaria|oficio/;

/** Ordem de interesse dos tipos quando há limite: leis primeiro. */
function prioridadeDoTipo(titulo: string): number {
  const texto = semAcentos(titulo).toLowerCase();
  if (/projeto/.test(texto)) return 4;
  if (/\blei(s)?\b/.test(texto) && !/complementar/.test(texto)) return 0;
  if (/complementar/.test(texto)) return 1;
  if (/decreto/.test(texto)) return 2;
  if (/resoluc/.test(texto)) return 3;
  if (/portaria/.test(texto)) return 5;
  return 6;
}

/** Tipo de documento de uma categoria ("Projeto de Leis Executivo" → "Projeto de Lei do Executivo"). */
function tipoDaCategoria(titulo: string): string {
  return tipoNoSingular(titulo).replace(/^(Projeto de Lei)s? (Legislativo|Executivo)$/i, '$1 do $2');
}

const chaveDaNorma = (norma: { tipo: string; ano: number; numero: number }) => `${norma.tipo.toLowerCase()}|${norma.ano}|${norma.numero}`;

interface NormaCandidata extends DocumentoNaArvore {
  tipo: string;
  numero: number;
  ano: number;
  assunto: string;
}

/** As normas numeradas de uma categoria (até `maximo`), da mais nova para a mais antiga. */
async function normasDaCategoria(ctx: ContextoDoJoomla, categoria: CategoriaEdocman, maximo = Number.POSITIVE_INFINITY): Promise<NormaCandidata[]> {
  const tipo = tipoDaCategoria(categoria.titulo);
  const normas: NormaCandidata[] = [];
  for (const documento of await documentosDaArvore(ctx, categoria.url, [categoria.titulo], 2, maximo)) {
    const titulo = lerTituloDeDocumento(documento.titulo);
    // Ano impossível no título ("Lei nº 266/2604") é erro de digitação: vale o da pasta.
    const anoDoTitulo = titulo?.ano && titulo.ano >= 1900 && titulo.ano <= new Date().getFullYear() + 1 ? titulo.ano : null;
    if (titulo?.ano && !anoDoTitulo) ctx.relatorio.avisar('Documentos com ano impossível no título (valeu o ano da pasta)', documento.titulo);
    const ano = anoDoTitulo ?? anoDoCaminho(documento.caminho);
    if (!titulo || !ano) {
      ctx.relatorio.avisar('Documentos sem número ou sem ano no título nem na pasta (não importados)', `${categoria.titulo}: ${documento.titulo}`);
      continue;
    }
    if (ctx.documentosDesde && ano < ctx.documentosDesde) continue;
    normas.push({ ...documento, tipo, numero: titulo.numero, ano, assunto: titulo.assunto });
  }
  // Da mais nova para a mais antiga; número repetido no site (dois arquivos para a mesma norma) fica uma vez só.
  const vistas = new Set<string>();
  return normas
    .sort((a, b) => b.ano - a.ano || b.numero - a.numero)
    .filter((norma) => {
      if (!vistas.has(chaveDaNorma(norma))) return vistas.add(chaveDaNorma(norma));
      ctx.relatorio.avisar('Normas publicadas duas vezes com o mesmo número no site antigo (ficou a primeira)', `${categoria.titulo}: ${norma.titulo}`);
      return false;
    })
    .slice(0, maximo);
}

/** Baixa a norma e lê a data no texto. `comTexto` diz se o arquivo tinha texto (digitalizado não tem). */
async function normaDoArquivo(ctx: Contexto, norma: NormaCandidata): Promise<{ documento: DocumentoDaFonte | null; comTexto: boolean }> {
  const texto = await textoDoDocumento(ctx, norma);
  const data = texto ? dataDaNorma(texto, norma.numero, norma.ano) : null;
  if (!data) {
    if (texto) ctx.relatorio.avisar('Normas sem data legível do ano delas no texto do arquivo (não importadas)', norma.titulo);
    return { documento: null, comTexto: texto !== null };
  }
  return {
    documento: {
      tipo: norma.tipo,
      numero: norma.numero,
      ano: norma.ano,
      // Título sem assunto ("Portaria nº 019/2026"): a ementa escrita no arquivo, se houver.
      ementa: norma.assunto || (texto ? ementaDoTexto(texto) : null) || norma.titulo,
      data,
      autoria: null,
      situacao: null,
      url: norma.download,
      rotulo: norma.titulo,
    },
    comTexto: true,
  };
}

async function importarDocumentos(ctx: ContextoDoJoomla): Promise<void> {
  const grupo = 'Documentos legislativos';
  const rotas = await rotasDoSite(ctx);
  const { categorias } = await paginaEdocman(ctx, rotas.legislacao);
  const escolhidas = categorias
    .filter((categoria) => categoria.total > 0)
    .filter((categoria) => {
      if (!COLECAO_SEM_NUMERO.test(semAcentos(categoria.titulo).toLowerCase())) return true;
      ctx.relatorio.avisar('Coleções e correspondência fora dos documentos legislativos (não importadas)', `${categoria.titulo} (${categoria.total})`);
      return false;
    })
    .sort((a, b) => prioridadeDoTipo(a.titulo) - prioridadeDoTipo(b.titulo));
  if (!(await leitorDePdfDisponivel())) {
    ctx.relatorio.avisar('Sem o pdfjs-dist: as normas em PDF ficam sem data e de fora (instale ou aponte PDFJS_DIST para o pdf.mjs do build legacy)');
  }
  // Só baixa o que ainda não está no portal (a data está dentro do arquivo).
  const existentes = await documentosExistentes(ctx);
  const documentos = ctx.limite ? await amostraDeNormas(ctx, grupo, escolhidas, existentes, ctx.limite) : await todasAsNormas(ctx, grupo, escolhidas, existentes);
  await gravarDocumentos(ctx, grupo, documentos);
}

/** Todas as normas das categorias (o que já está no portal fica de fora, menos com --atualizar). */
async function todasAsNormas(ctx: ContextoDoJoomla, grupo: string, categorias: CategoriaEdocman[], existentes: Set<string>): Promise<DocumentoDaFonte[]> {
  const candidatas: NormaCandidata[] = [];
  for (const categoria of categorias) candidatas.push(...(await normasDaCategoria(ctx, categoria)));
  const novas = candidatas.filter((norma) => ctx.atualizar || !existentes.has(chaveDaNorma(norma)));
  for (let indice = novas.length; indice < candidatas.length; indice++) ctx.relatorio.contar(grupo, 'existentes');
  console.log(`   ${candidatas.length} documentos numerados; lendo a data de ${novas.length} arquivos...`);
  const lidas = await emParalelo(novas, PARALELO, (norma) => normaDoArquivo(ctx, norma));
  return lidas.flatMap(({ documento }) => (documento ? [documento] : []));
}

/**
 * Com --limite: as normas mais recentes, alternando entre os tipos (leis primeiro), um arquivo por
 * vez, até o limite. Tipo cujos arquivos são digitalizados (sem texto, logo sem data) sai da vez
 * depois de dois seguidos, para não baixar à toa.
 */
async function amostraDeNormas(
  ctx: ContextoDoJoomla,
  grupo: string,
  categorias: CategoriaEdocman[],
  existentes: Set<string>,
  limite: number,
): Promise<DocumentoDaFonte[]> {
  // O dobro do que cabe a cada tipo: nem todo arquivo tem data legível.
  const porTipo = Math.max(3, Math.ceil(limite / Math.max(1, categorias.length)) * 2);
  const filas: { categoria: CategoriaEdocman; normas: NormaCandidata[]; semTexto: number }[] = [];
  for (const categoria of categorias) filas.push({ categoria, normas: await normasDaCategoria(ctx, categoria, porTipo), semTexto: 0 });
  console.log(`   amostra de até ${limite} normas, alternando entre ${filas.length} tipos...`);
  const documentos: DocumentoDaFonte[] = [];
  let jaNoPortal = 0;
  const cheia = () => documentos.length + jaNoPortal >= limite;
  while (!cheia() && filas.some((fila) => fila.normas.length > 0)) {
    for (const fila of filas) {
      if (cheia()) break;
      const norma = fila.normas.shift();
      if (!norma) continue;
      if (!ctx.atualizar && existentes.has(chaveDaNorma(norma))) {
        jaNoPortal++;
        ctx.relatorio.contar(grupo, 'existentes');
        continue;
      }
      const { documento, comTexto } = await normaDoArquivo(ctx, norma);
      if (documento) documentos.push(documento);
      fila.semTexto = comTexto ? 0 : fila.semTexto + 1;
      if (fila.semTexto >= 2 && fila.normas.length > 0) {
        ctx.relatorio.avisar('Tipos deixados de fora da amostra: arquivos digitalizados, sem texto para ler a data', fila.categoria.titulo);
        fila.normas = [];
      }
    }
  }
  return documentos;
}

async function documentosExistentes(ctx: Contexto): Promise<Set<string>> {
  const documentos = await comOrgao(ctx.orgaoId, (tx) =>
    tx.documentoLegislativo.findMany({ select: { numero: true, ano: true, tipo: { select: { nome: true } } } }),
  );
  return new Set(documentos.map((documento) => `${documento.tipo.nome.toLowerCase()}|${documento.ano}|${documento.numero}`));
}

/** Seções do SIC que viram documentos, agenda ou que só repetem outras: ficam fora da Transparência. */
const SECOES_FORA_DA_TRANSPARENCIA = /^sic-(legislacao|calendario-das-sessoes|atas-e-pautas-das-sessoes|ultimas-atualizacoes|mapa-do-site|atos-dos-vereadores|ouvidoria-e-sic)$/;

/** "sic-balancetes-mensais-2" → "Balancetes Mensais". */
function tituloDaSecao(slug: string): string {
  return nomeProprio(slug.replace(/^sic-/, '').replace(/-\d+$/, '').replace(/-/g, ' ').toUpperCase());
}

async function importarTransparencia(ctx: ContextoDoJoomla): Promise<void> {
  const rotas = await rotasDoSite(ctx);
  const itens: ItemNovo[] = [];
  const inicio = (await buscarPagina(`${ctx.portal}/`)).html;
  const sic = (await buscarPagina(rotas.sic)).html;

  // 1) Portal da transparência externo (o do Atricon e o do TCE são painéis de avaliação, não da Câmara).
  const semHttps = new Set<string>();
  for (const link of linksDoCorpo(`${inicio}${sic}`)) {
    if (!/transparencia/i.test(link.url) || /atricon|tce\.mt|radar/i.test(link.url) || hostDe(link.url) === ctx.hostDoPortal) continue;
    if (!/^https:\/\//i.test(link.url)) {
      if (!semHttps.has(link.url)) ctx.relatorio.avisar('Links de transparência sem https no site antigo (não importados)', link.url);
      semHttps.add(link.url);
      continue;
    }
    itens.push({
      categoria: 'RECEITAS_E_DESPESAS',
      titulo: 'Portal da Transparência',
      descricao: 'Portal externo da Câmara com receitas, despesas e demais dados financeiros.',
      url: link.url,
      referencia: null,
      data: null,
    });
  }

  // 2) Seções do SIC (categorias do Edocman), com a data de publicação de cada arquivo. Com
  // limite, algumas de cada seção (as mais recentes), até o total.
  const secoes = new Map<string, string>();
  for (const marca of `${inicio}${sic}`.matchAll(/<a[^>]+href="(?:https?:\/\/[^/"]+)?(\/sic-[a-z0-9-]+)"/gi)) {
    const slug = (marca[1] ?? '').slice(1);
    if (!SECOES_FORA_DA_TRANSPARENCIA.test(slug)) secoes.set(slug, enderecoAbsoluto(marca[1] ?? '', ctx.portal));
  }
  const porSecao = ctx.limite ? Math.max(1, Math.ceil(ctx.limite / Math.max(1, secoes.size))) : Number.POSITIVE_INFINITY;
  for (const [slug, url] of secoes) {
    if (ctx.limite && itens.length >= ctx.limite) break;
    const titulo = tituloDaSecao(slug);
    const categoria: CategoriaTransparencia = categoriaDaSecao(slug, titulo);
    const maximo = ctx.limite ? Math.min(porSecao, ctx.limite - itens.length) : porSecao;
    let documentos: DocumentoNaArvore[];
    try {
      documentos = (await documentosDaArvore(ctx, url, [titulo], 3, maximo, /^atas/)).slice(0, maximo);
    } catch (erro) {
      ctx.relatorio.avisar('Seções do SIC com link quebrado no site antigo', `${url} (${mensagem(erro)})`);
      continue;
    }
    for (const documento of documentos) {
      const contexto = [...documento.caminho].reverse().find((parte) => !periodoDoTitulo(parte)) ?? titulo;
      const referencia = [...documento.caminho].reverse().map(periodoDoTitulo).find(Boolean) ?? null;
      itens.push({
        categoria,
        titulo: documento.titulo.length <= 25 && !documento.titulo.includes(contexto) ? `${contexto}: ${documento.titulo}` : documento.titulo,
        descricao: null,
        url: documento.download,
        referencia,
        data: documento.postadoEm ? dataCivil(documento.postadoEm) : null,
      });
    }
  }
  await gravarTransparencia(ctx, 'Transparência', itens);
}

const IMPORTADORES: Record<(typeof PARTES)[number], (ctx: ContextoDoJoomla) => Promise<void>> = {
  orgao: importarOrgao,
  vereadores: importarVereadores,
  mesa: importarMesa,
  comissoes: importarComissoes,
  noticias: importarNoticias,
  sessoes: importarSessoes,
  documentos: importarDocumentos,
  transparencia: importarTransparencia,
  tamanhos: completarTamanhos,
  legendas: aplicarLegendas,
};

rodar(async () => {
  const { values } = parseArgs({
    options: {
      orgao: { type: 'string' },
      portal: { type: 'string' },
      so: { type: 'string' },
      atualizar: { type: 'boolean', default: false },
      'sem-tamanhos': { type: 'boolean', default: false },
      'documentos-desde': { type: 'string' },
      limite: { type: 'string' },
      pausa: { type: 'string' },
    },
  });
  const limite = values.limite === undefined ? null : Number(values.limite);
  if (limite !== null && (!Number.isInteger(limite) || limite < 1)) throw new Error(`Limite inválido: ${values.limite}`);
  const pausa = values.pausa === undefined ? 300 : Number(values.pausa);
  if (!Number.isInteger(pausa) || pausa < 0) throw new Error(`Pausa inválida: ${values.pausa}`);
  definirIntervaloEntreRequisicoes(pausa);

  const portal = enderecoDoSite(values.portal, 'portal');
  const base = await criarContexto({ slug: values.orgao, portal, atualizar: values.atualizar ?? false, tamanhos: !values['sem-tamanhos'] });
  const ctx: ContextoDoJoomla = { ...base, documentosDesde: anoDaOpcao(values['documentos-desde'], null), limite };
  if (limite) console.log(`Limite de ${limite} por lista; uma requisição a cada ${pausa} ms, no máximo.`);
  await executarPartes(ctx, PARTES, values.so, IMPORTADORES);
});
