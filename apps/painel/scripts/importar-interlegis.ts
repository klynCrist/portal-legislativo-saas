/**
 * Importa o conteúdo público de uma Câmara que usa o Portal Modelo do Interlegis (Plone) e o
 * SAPL para um órgão já implantado: dados de contato, vereadores (com foto e biografia), Mesa
 * Diretora, comissões, notícias, sessões (agenda e atas), leis, matérias da legislatura atual e a
 * transparência (arquivos das seções e os avisos de licitação, que o Portal Modelo publica como
 * notícia). A gravação fica no núcleo (importacao/nucleo.ts).
 *
 *   npm run importar:interlegis -- --orgao pocone \
 *     --portal https://www.pocone.mt.leg.br --sapl https://sapl.pocone.mt.leg.br
 *
 * Opções: --so vereadores,mesa,... (só essas partes, veja PARTES; `tamanhos` completa formato e
 * tamanho dos links que ficaram sem; `legendas` aplica as descrições de imagem do complemento), --atualizar, --sem-tamanhos (não pergunta o tamanho de cada
 * PDF), --leis-desde 2021, --materias-desde 2025.
 * Roda a partir de apps/painel com o tsconfig da raiz (o @portal/arquivos carrega o índice
 * do @portal/ui, que tem JSX) e o .env do painel (banco e ARQUIVOS_DIR).
 */
import { parseArgs } from 'node:util';
import type { CategoriaTransparencia, DadosDoEvento } from '@portal/db';
import { instanteNoFuso } from '@portal/ui';
import { htmlParaOEditor } from '@portal/ui/texto-do-editor';
import { linksDoCorpo, redesDaPagina } from './importacao/html';
import {
  aplicarLegendas,
  anoDaOpcao,
  type ComissaoDaFonte,
  completarTamanhos,
  type Contexto,
  criarContexto,
  type DocumentoDaFonte,
  dataCivil,
  ehPdf,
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
import { type ItemDaPasta, lerPagina, listarPasta, type PaginaDoPortal, tiposNaNavegacao } from './importacao/plone';
import { buscarPagina, emParalelo, type PaginaBaixada } from './importacao/rede';
import {
  type AutorDoSapl,
  type CargoDoSapl,
  type CasaDoSapl,
  type ComissaoDoSapl,
  type ComposicaoDaComissaoDoSapl,
  type ComposicaoDaMesaDoSapl,
  type LegislaturaDoSapl,
  listarDoSapl,
  type MateriaDoSapl,
  type MesaDoSapl,
  type ParlamentarDaLegislatura,
  type ParlamentarDoSapl,
  type ParticipacaoDoSapl,
  type PeriodoDoSapl,
  type SessaoLegislativaDoSapl,
  type SessaoPlenariaDoSapl,
  type TipoDoSapl,
} from './importacao/sapl';
import {
  categoriaDaSecao,
  dataPorExtenso,
  ehAvisoDeLicitacao,
  ehConteudoDeExemplo,
  emailValido,
  emHttps,
  espacos,
  formatoDoArquivo,
  lerTituloDeNorma,
  nomeProprio,
  ordinalFeminino,
  periodoDoTitulo,
  semAcentos,
  type TituloDeNorma,
  telefoneFormatado,
  textoPuro,
  tipoNoSingular,
  tituloSemExtensao,
} from './importacao/textos';

const PARTES = ['orgao', 'vereadores', 'mesa', 'comissoes', 'noticias', 'sessoes', 'leis', 'materias', 'transparencia', 'tamanhos', 'legendas'] as const;

interface ContextoDoInterlegis extends Contexto {
  sapl: string;
  leisDesde: number;
  materiasDesde: number | null;
}

// --- SAPL: legislatura e vereadores -------------------------------------------

interface Legislatura {
  legislatura: LegislaturaDoSapl;
  parlamentares: ParlamentarDaLegislatura[];
}

/** A legislatura de hoje (ou a mais recente) e os parlamentares com mandato nela. */
function legislaturaAtual(ctx: ContextoDoInterlegis): Promise<Legislatura> {
  return lembrar(ctx, 'legislatura', async () => {
    const legislaturas = await listarDoSapl<LegislaturaDoSapl>(ctx.sapl, 'parlamentares/legislatura');
    const hoje = new Date().toISOString().slice(0, 10);
    const legislatura =
      legislaturas.find((item) => item.data_inicio <= hoje && hoje <= item.data_fim) ??
      [...legislaturas].sort((a, b) => b.numero - a.numero)[0];
    if (!legislatura) throw new Error('o SAPL não tem legislatura cadastrada');
    const parlamentares = await listarDoSapl<ParlamentarDaLegislatura>(ctx.sapl, `parlamentares/legislatura/${legislatura.id}/parlamentares`);
    return { legislatura, parlamentares };
  });
}

/** Parlamentar do SAPL → vereador já cadastrado (pelo endereço gerado do nome). */
async function vereadoresPorParlamentar(ctx: ContextoDoInterlegis): Promise<Map<number, VereadorCadastrado>> {
  const { parlamentares } = await legislaturaAtual(ctx);
  const porSlug = await vereadoresCadastrados(ctx);
  const mapa = new Map<number, VereadorCadastrado>();
  for (const parlamentar of parlamentares) {
    const vereador = porSlug.get(slugDoVereador(nomeProprio(parlamentar.nome_parlamentar)));
    if (vereador) mapa.set(parlamentar.id, vereador);
  }
  return mapa;
}

// --- Partes -------------------------------------------------------------------

async function importarOrgao(ctx: ContextoDoInterlegis): Promise<void> {
  const [casa] = await listarDoSapl<CasaDoSapl>(ctx.sapl, 'base/casalegislativa');
  const enderecoDaCasa = casa
    ? [espacos(casa.endereco), `${casa.municipio}/${casa.uf}`, casa.cep ? `CEP ${casa.cep}` : ''].filter(Boolean).join(', ')
    : null;
  await gravarDadosDoOrgao(ctx, {
    email: casa ? emailValido(casa.email) : null,
    telefone: casa ? telefoneFormatado(casa.telefone) : null,
    endereco: enderecoDaCasa,
    redes: redesDaPagina((await buscarPagina(`${ctx.portal}/`)).html),
  });
}

async function importarVereadores(ctx: ContextoDoInterlegis): Promise<void> {
  const { legislatura, parlamentares } = await legislaturaAtual(ctx);
  const detalhes = new Map(
    (await listarDoSapl<ParlamentarDoSapl>(ctx.sapl, 'parlamentares/parlamentar')).map((parlamentar) => [parlamentar.id, parlamentar]),
  );
  const gabinetes = parlamentares.map((parlamentar) => espacos(detalhes.get(parlamentar.id)?.numero_gab_parlamentar ?? ''));
  if (gabinetes.some((numero, indice) => numero && gabinetes.indexOf(numero) !== indice)) {
    ctx.relatorio.avisar('Número do gabinete não importado: no SAPL, o mesmo número aparece para vários vereadores');
  }
  await gravarVereadores(
    ctx,
    parlamentares.map((parlamentar) => {
      const detalhe = detalhes.get(parlamentar.id);
      const foto = detalhe?.fotografia || parlamentar.fotografia;
      return {
        nome: nomeProprio(parlamentar.nome_parlamentar),
        partido: parlamentar.partido ? espacos(parlamentar.partido) : null,
        biografia: detalhe?.biografia?.trim() ? detalhe.biografia : null,
        email: detalhe ? emailValido(detalhe.email) : null,
        telefone: detalhe ? telefoneFormatado(detalhe.telefone || detalhe.telefone_celular) : null,
        foto: foto ? emHttps(foto) : null,
        ativo: parlamentar.ativo,
      };
    }),
  );
  if (parlamentares.some((parlamentar) => detalhes.get(parlamentar.id)?.email)) {
    ctx.relatorio.avisar(
      `Telefones e e-mails dos vereadores vieram do SAPL (${legislatura.data_inicio.slice(0, 4)}–${legislatura.data_fim.slice(0, 4)}), onde a Câmara já os publica; vários parecem pessoais: vale confirmar com a Câmara`,
    );
  }
}

async function importarMesa(ctx: ContextoDoInterlegis): Promise<void> {
  const { legislatura } = await legislaturaAtual(ctx);
  const sessoes = (await listarDoSapl<SessaoLegislativaDoSapl>(ctx.sapl, 'parlamentares/sessaolegislativa', { legislatura: legislatura.id }))
    .filter((sessao) => sessao.legislatura === legislatura.id)
    .sort((a, b) => b.data_inicio.localeCompare(a.data_inicio));
  const mesas = await listarDoSapl<MesaDoSapl>(ctx.sapl, 'parlamentares/mesadiretora');
  const composicao = await listarDoSapl<ComposicaoDaMesaDoSapl>(ctx.sapl, 'parlamentares/composicaomesa');
  const cargos = new Map((await listarDoSapl<CargoDoSapl>(ctx.sapl, 'parlamentares/cargomesa')).map((cargo) => [cargo.id, cargo]));

  // A mesa mais recente da legislatura que tem composição (a do ano corrente pode não ter sido lançada).
  let escolhida: { mesa: MesaDoSapl; sessao: SessaoLegislativaDoSapl } | null = null;
  for (const sessao of sessoes) {
    const mesa = mesas.find((item) => item.sessao_legislativa === sessao.id && composicao.some((membro) => membro.mesa_diretora === item.id));
    if (mesa) {
      escolhida = { mesa, sessao };
      break;
    }
  }
  if (!escolhida) {
    ctx.relatorio.avisar('Mesa Diretora: o SAPL não tem a composição da legislatura atual');
    return;
  }
  const { mesa, sessao } = escolhida;
  const inicio = Number((mesa.data_inicio ?? sessao.data_inicio).slice(0, 4));
  const fim = mesa.data_fim ? Number(mesa.data_fim.slice(0, 4)) : inicio + 1;
  const mandato = fim > inicio ? `Biênio ${inicio}–${fim}` : `${inicio}`;
  const vereadores = await vereadoresPorParlamentar(ctx);
  const membros: MembroDaMesaDaFonte[] = [];
  for (const membro of composicao.filter((item) => item.mesa_diretora === mesa.id).sort((a, b) => a.cargo - b.cargo)) {
    const vereador = vereadores.get(membro.parlamentar);
    const cargo = espacos(cargos.get(membro.cargo)?.descricao ?? 'Membro');
    if (vereador) membros.push({ vereador, cargo, mandato });
    else ctx.relatorio.avisar('Mesa Diretora: membro sem vereador cadastrado (rode a parte "vereadores" antes)', `${cargo} (parlamentar ${membro.parlamentar})`);
  }
  await gravarMesa(ctx, membros);
}

async function importarComissoes(ctx: ContextoDoInterlegis): Promise<void> {
  const comissoes = (await listarDoSapl<ComissaoDoSapl>(ctx.sapl, 'comissoes/comissao')).filter((comissao) => comissao.ativa);
  const composicoes = await listarDoSapl<ComposicaoDaComissaoDoSapl>(ctx.sapl, 'comissoes/composicao');
  const periodos = new Map((await listarDoSapl<PeriodoDoSapl>(ctx.sapl, 'comissoes/periodo')).map((periodo) => [periodo.id, periodo]));
  const participacoes = await listarDoSapl<ParticipacaoDoSapl>(ctx.sapl, 'comissoes/participacao');
  const cargos = new Map((await listarDoSapl<CargoDoSapl>(ctx.sapl, 'comissoes/cargocomissao')).map((cargo) => [cargo.id, cargo]));
  const vereadores = await vereadoresPorParlamentar(ctx);
  const daFonte: ComissaoDaFonte[] = [];
  for (const comissao of comissoes) {
    const nome = nomeProprio(comissao.nome).replace(/\.$/, '');
    // A composição do período mais recente.
    const composicao = composicoes
      .filter((item) => item.comissao === comissao.id)
      .sort((a, b) => (periodos.get(b.periodo)?.data_inicio ?? '').localeCompare(periodos.get(a.periodo)?.data_inicio ?? ''))[0];
    if (!composicao) ctx.relatorio.avisar('Comissões sem composição no SAPL', nome);
    const periodo = composicao ? periodos.get(composicao.periodo) : undefined;
    if (periodo?.data_fim && periodo.data_fim < new Date().toISOString().slice(0, 10)) {
      ctx.relatorio.avisar('Comissões cuja composição mais recente no SAPL já venceu (importada assim mesmo)', `${nome}: ${periodo.data_inicio} a ${periodo.data_fim}`);
    }
    const membros: ComissaoDaFonte['membros'] = [];
    for (const participacao of participacoes.filter((item) => composicao && item.composicao === composicao.id && item.titular)) {
      const vereador = vereadores.get(participacao.parlamentar);
      if (!vereador) {
        ctx.relatorio.avisar('Comissões: membro sem vereador cadastrado', `${nome} (parlamentar ${participacao.parlamentar})`);
        continue;
      }
      const cargo = espacos(cargos.get(participacao.cargo)?.nome ?? '');
      const funcao = funcaoNaComissao(cargo);
      if (!funcao) ctx.relatorio.avisar(`Comissões: o cargo "${cargo}" não existe no portal e ficou como Membro`, `${vereador.nome} (${nome})`);
      membros.push({ vereador, funcao: funcao ?? 'MEMBRO' });
    }
    daFonte.push({ nome, descricao: comissao.finalidade?.trim() ? textoPuro(comissao.finalidade) : null, membros });
  }
  await gravarComissoes(ctx, daFonte);
}

// --- Pasta de notícias (notícias e avisos de licitação) -------------------------

type Destino = 'noticia' | 'licitacao' | 'exemplo' | 'outro';

interface ItemDaPastaDeNoticias extends ItemDaPasta {
  destino: Destino;
}

function pastaDeNoticias(ctx: ContextoDoInterlegis): Promise<ItemDaPastaDeNoticias[]> {
  return lembrar(ctx, 'pasta-de-noticias', async () => {
    const url = `${ctx.portal}/institucional/noticias`;
    const tipos = tiposNaNavegacao((await buscarPagina(url)).html);
    return (await listarPasta(url)).map((item) => {
      const tipo = tipos.get(item.url);
      // Os arquivos (editais em PDF) são anexos: os avisos apontam para eles. A licitação vem
      // antes do exemplo: há aviso gravado por cima de uma notícia de exemplo do Portal Modelo.
      const destino: Destino = item.ehArquivo
        ? 'outro'
        : ehAvisoDeLicitacao(item.titulo)
          ? 'licitacao'
          : ehConteudoDeExemplo(item.id, item.descricao)
            ? 'exemplo'
            : tipo === 'news-item'
              ? 'noticia'
              : 'outro';
      return { ...item, destino };
    });
  });
}

async function lerPaginas<T extends { url: string }>(itens: T[]): Promise<{ item: T; pagina: PaginaDoPortal }[]> {
  return emParalelo(itens, PARALELO, async (item) => ({ item, pagina: lerPagina((await buscarPagina(item.url)).html) }));
}

function corpoDaNoticia(pagina: PaginaDoPortal): string {
  if (pagina.corpo) return pagina.corpo.replace(/http:\/\/([\w.-]+\.leg\.br)/gi, 'https://$1');
  return pagina.descricao ? htmlParaOEditor(pagina.descricao) : '';
}

async function importarNoticias(ctx: ContextoDoInterlegis): Promise<void> {
  const pasta = await pastaDeNoticias(ctx);
  for (const item of pasta.filter((item) => item.destino === 'exemplo')) {
    ctx.relatorio.avisar('Notícias de exemplo do Portal Modelo, nunca apagadas do site (não importadas)', item.titulo || item.id);
  }
  const licitacoes = pasta.filter((item) => item.destino === 'licitacao').length;
  if (licitacoes) {
    ctx.relatorio.avisar(`Avisos de licitação publicados como notícia no site antigo: ${licitacoes}, levados para a Transparência (parte "transparencia")`);
  }
  for (const item of pasta.filter((item) => item.destino === 'outro' && !item.ehArquivo)) {
    ctx.relatorio.avisar('Páginas da pasta de notícias que não são notícia (não importadas)', item.titulo || item.id);
  }
  const paginas = await lerPaginas(pasta.filter((item) => item.destino === 'noticia'));
  await gravarNoticias(
    ctx,
    paginas.map(({ item, pagina }) => {
      const quando = pagina.publicadoEm ?? pagina.modificadoEm;
      return {
        titulo: pagina.titulo || item.titulo,
        resumo: pagina.descricao || null,
        conteudo: corpoDaNoticia(pagina),
        publicadaEm: quando ? instanteNoFuso(quando, ctx.fuso) : null,
        imagem: pagina.temImagem ? `${item.url}/image` : null,
        legenda: pagina.legenda,
      };
    }),
  );
}

// --- Documentos (atas, leis, matérias) ------------------------------------------

async function importarSessoes(ctx: ContextoDoInterlegis): Promise<void> {
  const { legislatura } = await legislaturaAtual(ctx);
  const tipos = new Map((await listarDoSapl<TipoDoSapl>(ctx.sapl, 'sessao/tiposessaoplenaria')).map((tipo) => [tipo.id, nomeProprio(tipo.nome ?? '')]));
  const sessoes = (await listarDoSapl<SessaoPlenariaDoSapl>(ctx.sapl, 'sessao/sessaoplenaria', { legislatura: legislatura.id }))
    .filter((sessao) => sessao.legislatura === legislatura.id && sessao.data_inicio)
    .sort((a, b) => `${a.data_inicio}${a.hora_inicio}`.localeCompare(`${b.data_inicio}${b.hora_inicio}`));
  const local = ctx.complemento?.localDasSessoes ?? null;

  const eventos: DadosDoEvento[] = [];
  for (const sessao of sessoes) {
    const tipo = tipos.get(sessao.tipo) || 'Plenária';
    const inicio = instanteNoFuso(`${sessao.data_inicio}T${(sessao.hora_inicio || '00:00').slice(0, 5)}`, ctx.fuso);
    if (!inicio) continue;
    const fim = sessao.hora_fim ? instanteNoFuso(`${sessao.data_fim || sessao.data_inicio}T${sessao.hora_fim.slice(0, 5)}`, ctx.fuso) : null;
    const video = sessao.url_video?.trim();
    eventos.push({
      titulo: `${ordinalFeminino(sessao.numero)} Sessão ${tipo}`,
      tipo: `Sessão ${tipo}`,
      descricao: null,
      inicio,
      fim: fim && fim > inicio ? fim : null,
      local,
      linkTransmissao: video && /^https:\/\//i.test(emHttps(video)) ? emHttps(video) : null,
      publicado: true,
    });
  }
  await gravarEventos(ctx, 'Agenda (sessões)', [...eventos, ...eventosDoComplemento(ctx, local)]);

  // Atas das sessões: documentos, com o PDF no SAPL.
  await gravarDocumentos(
    ctx,
    'Atas das sessões',
    sessoes.flatMap((sessao): DocumentoDaFonte[] => {
      if (!sessao.upload_ata) return [];
      const tipo = tipos.get(sessao.tipo) || 'Plenária';
      const titulo = `${ordinalFeminino(sessao.numero)} Sessão ${tipo}`;
      return [
        {
          tipo: `Ata de Sessão ${tipo}`,
          numero: sessao.numero,
          ano: Number(sessao.data_inicio.slice(0, 4)),
          ementa: `Ata da ${titulo}, realizada em ${dataPorExtenso(sessao.data_inicio)}.`,
          data: sessao.data_inicio,
          autoria: null,
          situacao: null,
          url: emHttps(sessao.upload_ata),
          rotulo: titulo,
        },
      ];
    }),
  );
}

async function importarLeis(ctx: ContextoDoInterlegis): Promise<void> {
  const raiz = `${ctx.portal}/leis/legislacao-municipal`;
  const pastas = (await listarPasta(raiz))
    .filter((item) => !item.ehArquivo)
    .map((item) => ({ ...item, ano: Number(/\b(?:19|20)\d{2}\b/.exec(item.titulo)?.[0] ?? Number.NaN) }));
  for (const pasta of pastas.filter((item) => Number.isNaN(item.ano))) {
    ctx.relatorio.avisar('Pastas de leis sem ano no título (não importadas)', pasta.titulo);
  }

  const arquivos: { item: ItemDaPasta; norma: TituloDeNorma }[] = [];
  for (const pasta of pastas.filter((item) => item.ano >= ctx.leisDesde)) {
    for (const item of await listarPasta(pasta.url)) {
      if (!item.ehArquivo) {
        ctx.relatorio.avisar('Itens das pastas de leis que não são arquivo (não importados)', `${pasta.titulo}: ${item.titulo}`);
        continue;
      }
      const norma = lerTituloDeNorma(item.titulo);
      if (!norma) {
        ctx.relatorio.avisar('Arquivos de leis com título fora do padrão "Lei nº X de D de mês de AAAA" (autógrafos e outros, não importados)', item.titulo);
        continue;
      }
      arquivos.push({ item, norma });
    }
  }
  await gravarDocumentos(
    ctx,
    'Leis',
    arquivos.map(({ item, norma }) => ({
      tipo: norma.tipo,
      numero: norma.numero,
      ano: norma.ano,
      ementa: item.descricao || tituloSemExtensao(item.titulo),
      data: norma.data,
      autoria: null,
      situacao: null,
      url: item.url,
      rotulo: tituloSemExtensao(item.titulo),
    })),
  );
}

/** Ementa do SAPL com as quebras de linha do navegador (CRLF) trocadas por LF. */
function ementaLimpa(texto: string): string {
  return texto
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function importarMaterias(ctx: ContextoDoInterlegis): Promise<void> {
  const { legislatura } = await legislaturaAtual(ctx);
  const desde = ctx.materiasDesde ?? Number(legislatura.data_inicio.slice(0, 4));
  const tipos = new Map(
    (await listarDoSapl<TipoDoSapl>(ctx.sapl, 'materia/tipomaterialegislativa')).map((tipo) => [tipo.id, tipoNoSingular(tipo.descricao ?? tipo.sigla ?? 'Matéria')]),
  );
  const autores = new Map((await listarDoSapl<AutorDoSapl>(ctx.sapl, 'base/autor')).map((autor) => [autor.id, nomeProprio(autor.nome)]));
  const materias: MateriaDoSapl[] = [];
  for (let ano = desde; ano <= new Date().getFullYear(); ano++) {
    materias.push(...(await listarDoSapl<MateriaDoSapl>(ctx.sapl, 'materia/materialegislativa', { ano })).filter((materia) => materia.ano === ano));
  }
  console.log(`   ${materias.length} matérias de ${desde} em diante`);
  await gravarDocumentos(
    ctx,
    'Matérias legislativas',
    materias.flatMap((materia): DocumentoDaFonte[] => {
      if (!materia.data_apresentacao) return [];
      const tipo = tipos.get(materia.tipo) ?? 'Matéria Legislativa';
      return [
        {
          tipo,
          numero: materia.numero,
          ano: materia.ano,
          ementa: ementaLimpa(materia.ementa) || '(sem ementa no SAPL)',
          data: materia.data_apresentacao,
          autoria: materia.autores.flatMap((id) => autores.get(id) ?? []).join(', ') || null,
          situacao: materia.em_tramitacao ? 'Em tramitação' : espacos(materia.resultado ?? '') || null,
          url: materia.texto_original ? emHttps(materia.texto_original) : null,
        },
      ];
    }),
  );
}

// --- Transparência ------------------------------------------------------------------

interface AlvoDaVarredura {
  url: string;
  titulo: string;
  categoria: CategoriaTransparencia;
  /** Período da pasta mais próxima com ano no título (ex.: "2025", "1° Quadrimestre 2022"). */
  referencia: string | null;
  /** Título da pasta mais próxima que não é período: completa os títulos genéricos dos arquivos. */
  contexto: string;
}

/** Título de arquivo genérico ("2025", "Ata", "Ofício") ganha o nome da pasta: "Estagiários: 2025". */
function tituloComContexto(titulo: string, contexto: string): string {
  const primeira = semAcentos(contexto).toLowerCase().split(/\s+/)[0] ?? '';
  const generico = titulo.length <= 25 && !semAcentos(titulo).toLowerCase().includes(primeira);
  return contexto && generico ? `${contexto}: ${titulo}` : titulo;
}

/** Vídeo embutido numa página (YouTube, Vimeo) não é documento da transparência. */
function ehVideo(url: string): boolean {
  return /youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com/i.test(url);
}

/**
 * Arquivos e links de uma seção da transparência do Portal Modelo: arquivos das pastas (até
 * `profundidade` níveis), "Links" e "Janelas" que levam a outro sistema e, nas páginas, os
 * links para arquivo e para outros sites.
 */
async function varrerSecao(ctx: ContextoDoInterlegis, alvo: AlvoDaVarredura, profundidade: number, visitados: Set<string>): Promise<ItemNovo[]> {
  if (visitados.has(alvo.url) || visitados.size > 800) return [];
  visitados.add(alvo.url);
  let baixada: PaginaBaixada;
  try {
    baixada = await buscarPagina(alvo.url);
  } catch (erro) {
    ctx.relatorio.avisar('Páginas da transparência que não abriram', `${alvo.url} (${mensagem(erro)})`);
    return [];
  }
  const base = { categoria: alvo.categoria, referencia: alvo.referencia, data: null };
  if (hostDe(baixada.urlFinal) !== ctx.hostDoPortal) {
    return ehVideo(baixada.urlFinal) ? [] : [{ ...base, titulo: alvo.titulo, descricao: null, url: baixada.urlFinal }];
  }

  const pagina = lerPagina(baixada.html);
  const itens = await listarPasta(alvo.url);
  if (itens.length === 0) {
    if (pagina.janela && !ehVideo(pagina.janela)) {
      return [{ ...base, titulo: pagina.titulo || alvo.titulo, descricao: pagina.descricao || null, url: pagina.janela }];
    }
    return linksDoCorpo(pagina.corpo)
      .filter((link) => !ehVideo(link.url) && (formatoDoArquivo(null, link.url) !== null || hostDe(link.url) !== ctx.hostDoPortal))
      .map((link) => ({
        ...base,
        titulo: link.texto.length >= 8 ? link.texto : pagina.titulo || alvo.titulo,
        descricao: pagina.descricao || null,
        url: link.url,
      }));
  }

  const encontrados: ItemNovo[] = [];
  for (const item of itens) {
    if (item.ehArquivo) {
      const titulo = tituloComContexto(tituloSemExtensao(item.titulo) || item.id, alvo.contexto);
      const descricao = item.descricao && item.descricao !== item.titulo ? item.descricao : null;
      encontrados.push({ ...base, titulo, descricao, url: item.url });
    } else if (profundidade > 0) {
      const periodo = periodoDoTitulo(item.titulo);
      encontrados.push(
        ...(await varrerSecao(
          ctx,
          {
            url: item.url,
            titulo: item.titulo,
            categoria: alvo.categoria,
            referencia: periodo ?? alvo.referencia,
            contexto: periodo ? alvo.contexto : item.titulo,
          },
          profundidade - 1,
          visitados,
        )),
      );
    }
  }
  return encontrados;
}

/** Seções da transparência: os filhos diretos de /transparencia na navegação. */
function secoesDaTransparencia(html: string, raiz: string): { url: string; slug: string; titulo: string }[] {
  const secoes = new Map<string, { url: string; slug: string; titulo: string }>();
  for (const marca of html.matchAll(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const url = emHttps(marca[1] ?? '');
    const slug = url.startsWith(`${raiz}/`) ? url.slice(raiz.length + 1) : '';
    if (!slug || /[/#?]/.test(slug) || secoes.has(url)) continue;
    secoes.set(url, { url, slug, titulo: textoPuro(marca[2] ?? '') || slug });
  }
  return [...secoes.values()];
}

async function importarTransparencia(ctx: ContextoDoInterlegis): Promise<void> {
  const itens: ItemNovo[] = [];

  // 1) Avisos de licitação que o site antigo publicou como notícia.
  const avisos = (await pastaDeNoticias(ctx)).filter((item) => item.destino === 'licitacao');
  for (const { item, pagina } of await lerPaginas(avisos)) {
    const pdf = linksDoCorpo(pagina.corpo).find((link) => ehPdf(link.url));
    const quando = pagina.publicadoEm ?? pagina.modificadoEm;
    const descricaoDeExemplo = ehConteudoDeExemplo('', pagina.descricao);
    if (descricaoDeExemplo || ehConteudoDeExemplo(item.id, '')) {
      ctx.relatorio.avisar(
        'Avisos de licitação gravados por cima das notícias de exemplo do Portal Modelo (a descrição de exemplo não foi importada)',
        `${item.id}: ${pagina.titulo || item.titulo}`,
      );
    }
    itens.push({
      categoria: 'LICITACOES_E_CONTRATOS',
      titulo: pagina.titulo || item.titulo,
      descricao: pagina.descricao && !descricaoDeExemplo ? pagina.descricao : null,
      url: pdf?.url ?? item.url,
      referencia: null,
      data: quando ? dataCivil(quando) : null,
    });
    if (!pdf) ctx.relatorio.avisar('Avisos de licitação sem PDF no texto (o link aponta para a página do site antigo)', pagina.titulo || item.titulo);
  }

  // 2) A página de transparência: o portal externo (links com texto; os que são só imagem
  // ficam de fora, não têm nome) e as seções.
  const raiz = `${ctx.portal}/transparencia`;
  const { html } = await buscarPagina(raiz);
  for (const link of linksDoCorpo(lerPagina(html).corpo).filter((link) => link.texto && hostDe(link.url) !== ctx.hostDoPortal)) {
    itens.push({
      categoria: 'RECEITAS_E_DESPESAS',
      titulo: nomeProprio(link.texto),
      descricao: 'Portal externo da Câmara com receitas, despesas e demais dados financeiros.',
      url: link.url,
      referencia: null,
      data: null,
    });
  }
  const visitados = new Set<string>([raiz]);
  for (const secao of secoesDaTransparencia(html, raiz)) {
    const categoria = categoriaDaSecao(secao.slug, secao.titulo);
    itens.push(
      ...(await varrerSecao(ctx, { url: secao.url, titulo: secao.titulo, categoria, referencia: null, contexto: secao.titulo }, 3, visitados)),
    );
  }
  await gravarTransparencia(ctx, 'Transparência', itens);
}

const IMPORTADORES: Record<(typeof PARTES)[number], (ctx: ContextoDoInterlegis) => Promise<void>> = {
  orgao: importarOrgao,
  vereadores: importarVereadores,
  mesa: importarMesa,
  comissoes: importarComissoes,
  noticias: importarNoticias,
  sessoes: importarSessoes,
  leis: importarLeis,
  materias: importarMaterias,
  transparencia: importarTransparencia,
  tamanhos: completarTamanhos,
  legendas: aplicarLegendas,
};

rodar(async () => {
  const { values } = parseArgs({
    options: {
      orgao: { type: 'string' },
      portal: { type: 'string' },
      sapl: { type: 'string' },
      so: { type: 'string' },
      atualizar: { type: 'boolean', default: false },
      'sem-tamanhos': { type: 'boolean', default: false },
      'leis-desde': { type: 'string' },
      'materias-desde': { type: 'string' },
    },
  });
  const portal = enderecoDoSite(values.portal, 'portal');
  const sapl = enderecoDoSite(values.sapl, 'sapl');
  const base = await criarContexto({ slug: values.orgao, portal, atualizar: values.atualizar ?? false, tamanhos: !values['sem-tamanhos'] });
  const ctx: ContextoDoInterlegis = {
    ...base,
    sapl,
    leisDesde: anoDaOpcao(values['leis-desde'], 1900) ?? 1900,
    materiasDesde: anoDaOpcao(values['materias-desde'], null),
  };
  await executarPartes(ctx, PARTES, values.so, IMPORTADORES);
});
