/**
 * Núcleo do kit de importação de sites antigos de Câmaras: contexto da execução, relatório e a
 * gravação pelas mesmas funções do Painel do Órgão (RLS do órgão e registro no histórico, com o
 * autor "Importação do site anterior"). Cada fonte (Portal Modelo do Interlegis com SAPL, Joomla
 * da GWS...) lê o site, monta os dados nos formatos abaixo e chama as funções `gravar*`. Rodar de
 * novo só cria o que falta e não mexe no que a Câmara editou depois, a não ser com --atualizar.
 * PDFs ficam como link para o site de origem (conteúdo migrado), com formato e tamanho; fotos e
 * imagens são baixadas e passam pelo mesmo preparo do envio pelo painel.
 */
import { caminhoDaVariante, caminhoDoArquivo, gerarChave, nomeAmigavel, obterArmazenamento } from '@portal/arquivos';
import { processarArquivo } from '@portal/arquivos/imagens';
import {
  type AutorDaAlteracao,
  alterarCargoNaMesa,
  alterarFuncaoNaComissao,
  atualizarComissao,
  atualizarDadosDoOrgao,
  atualizarDocumento,
  atualizarEvento,
  atualizarItemDeTransparencia,
  atualizarNoticia,
  atualizarVereador,
  comOrgao,
  criarComissao,
  criarDocumento,
  criarEvento,
  criarItemDeTransparencia,
  criarNoticia,
  criarVereador,
  type DadosDaNoticia,
  type DadosDoDocumento,
  type DadosDoEvento,
  type DadosDoItemDeTransparencia,
  type DadosDoVereador,
  type FuncaoComissao,
  incluirNaComissao,
  incluirNaMesa,
  obterDadosDoOrgao,
  obterPrisma,
  type RedesDoOrgao,
  registrarArquivo,
  salvarTipoDeDocumento,
} from '@portal/db';
import { fusoDaUf, gerarSlug, instanteNoFuso } from '@portal/ui';
import { htmlParaOEditor } from '@portal/ui/texto-do-editor';
import { COMPLEMENTOS, type Complemento } from './complementos';
import { baixar, cabecalhoDoArquivo, emParalelo } from './rede';
import { formatoDoArquivo, ordinalConcordante } from './textos';

export const AUTOR: AutorDaAlteracao = { usuarioId: 'importacao', nome: 'Importação do site anterior', email: '', ip: null };
/** Requisições ao mesmo tempo nos servidores da Câmara. */
export const PARALELO = 4;

// --- Relatório ----------------------------------------------------------------

interface Contagem {
  criados: number;
  atualizados: number;
  existentes: number;
  falhas: number;
}

export class Relatorio {
  private readonly contagens = new Map<string, Contagem>();
  private readonly avisos = new Map<string, string[]>();

  contar(grupo: string, campo: keyof Contagem): void {
    const contagem = this.contagens.get(grupo) ?? { criados: 0, atualizados: 0, existentes: 0, falhas: 0 };
    contagem[campo]++;
    this.contagens.set(grupo, contagem);
  }

  avisar(aviso: string, exemplo?: string): void {
    const exemplos = this.avisos.get(aviso) ?? [];
    if (exemplo !== undefined) exemplos.push(exemplo);
    this.avisos.set(aviso, exemplos);
  }

  imprimir(): void {
    console.log('\n=== Resultado ===');
    for (const [grupo, c] of this.contagens) {
      const partes = [`${c.criados} criados`];
      if (c.atualizados) partes.push(`${c.atualizados} atualizados`);
      if (c.existentes) partes.push(`${c.existentes} já existiam`);
      if (c.falhas) partes.push(`${c.falhas} com erro`);
      console.log(`- ${grupo}: ${partes.join(', ')}`);
    }
    if (this.avisos.size === 0) return;
    console.log('\n=== Observações ===');
    for (const [aviso, exemplos] of this.avisos) {
      console.log(`- ${aviso}${exemplos.length ? ` (${exemplos.length})` : ''}`);
      for (const exemplo of exemplos.slice(0, 8)) console.log(`    · ${exemplo}`);
      if (exemplos.length > 8) console.log(`    · ... e mais ${exemplos.length - 8}`);
    }
  }
}

// --- Contexto -----------------------------------------------------------------

export interface Contexto {
  orgaoId: string;
  slug: string;
  fuso: string;
  /** Endereço https do site antigo, sem barra no fim. */
  portal: string;
  hostDoPortal: string;
  atualizar: boolean;
  /** Pergunta formato e tamanho de cada arquivo de origem (HEAD). */
  tamanhos: boolean;
  complemento: Complemento | null;
  relatorio: Relatorio;
  memoria: Map<string, Promise<unknown>>;
}

/** Resultado guardado por execução (a mesma leitura serve a várias partes). */
export function lembrar<T>(ctx: Contexto, chave: string, obter: () => Promise<T>): Promise<T> {
  let valor = ctx.memoria.get(chave) as Promise<T> | undefined;
  if (!valor) {
    valor = obter();
    ctx.memoria.set(chave, valor);
  }
  return valor;
}

export function mensagem(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

/** Conta o resultado de uma gravação do painel e anota o motivo da recusa. */
export function anotar(ctx: Contexto, grupo: string, rotulo: string, resultado: { ok: boolean; erro?: string }, criado: boolean): boolean {
  if (resultado.ok) {
    ctx.relatorio.contar(grupo, criado ? 'criados' : 'atualizados');
    return true;
  }
  ctx.relatorio.contar(grupo, 'falhas');
  ctx.relatorio.avisar(`${grupo}: recusados pelo painel`, `${rotulo} (${resultado.erro})`);
  return false;
}

/** "AAAA-MM-DD" (ou o começo de "AAAA-MM-DDTHH:MM") → data civil, à meia-noite UTC. */
export function dataCivil(texto: string): Date {
  return new Date(`${texto.slice(0, 10)}T00:00:00Z`);
}

export function ehPdf(url: string): boolean {
  try {
    return /\.pdf$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

export function hostDe(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

export interface ArquivoDeOrigem {
  /** Ex.: "PDF"; página da web: `null`. */
  formato: string | null;
  bytes: number | null;
}

/**
 * Formato e tamanho de cada arquivo de origem (HEAD), para o link mostrar os dois (eMAG). Muitos
 * arquivos não têm extensão no endereço: o formato vem do tipo que o servidor informa. Com
 * --sem-tamanhos, só a extensão.
 */
export async function arquivosDe(ctx: Contexto, urls: string[]): Promise<Map<string, ArquivoDeOrigem>> {
  const unicos = [...new Set(urls)];
  if (!ctx.tamanhos || unicos.length === 0) {
    return new Map(unicos.map((url) => [url, { formato: formatoDoArquivo(null, url), bytes: null }]));
  }
  console.log(`   formato e tamanho de ${unicos.length} arquivos...`);
  const cabecalhos = await emParalelo(unicos, 6, cabecalhoDoArquivo);
  return new Map(
    unicos.map((url, indice) => {
      const cabecalho = cabecalhos[indice];
      if (cabecalho?.quebrado) ctx.relatorio.avisar('Links quebrados no site antigo (importados assim mesmo; corrigir no painel)', url);
      const formato = formatoDoArquivo(cabecalho?.tipo ?? null, url, cabecalho?.nomeDoArquivo ?? null);
      return [url, { formato, bytes: formato ? (cabecalho?.bytes ?? null) : null }];
    }),
  );
}

/**
 * Guarda uma imagem baixada como se tivesse sido enviada pelo painel: recodificada, sem
 * metadados, com as versões reduzidas (o mesmo caminho do `guardarArquivo` de lib/arquivos.ts,
 * que recebe o File do formulário).
 */
export async function guardarImagem(ctx: Contexto, url: string, nome: string): Promise<string | null> {
  try {
    const processado = await processarArquivo(await baixar(url), 'imagem');
    const chave = gerarChave();
    const caminho = caminhoDoArquivo(ctx.orgaoId, chave, processado.extensao);
    const armazenamento = obterArmazenamento();
    await armazenamento.salvar(caminho, processado.dados);
    for (const variante of processado.variantes) {
      await armazenamento.salvar(caminhoDaVariante(caminho, variante.largura), variante.dados);
    }
    const { id } = await registrarArquivo(ctx.orgaoId, null, {
      chave,
      caminho,
      nome: nomeAmigavel(nome, processado.extensao),
      nomeOriginal: (url.split('/').pop() || nome).slice(0, 255),
      tipo: processado.tipo,
      bytes: processado.dados.length,
      largura: processado.largura,
      altura: processado.altura,
      variantes: processado.variantes.map((variante) => variante.largura),
    });
    return id;
  } catch (erro) {
    ctx.relatorio.avisar('Imagens que não puderam ser baixadas ou lidas', `${url} (${mensagem(erro)})`);
    return null;
  }
}

// --- Dados do órgão -------------------------------------------------------------

export interface ContatosDaFonte {
  email?: string | null;
  telefone?: string | null;
  endereco?: string | null;
  redes?: RedesDoOrgao;
}

/**
 * Contatos, atendimento, "Sobre", redes e encarregado. O complemento (conferido à mão) vale mais
 * que o que a fonte achou; sem --atualizar, só preenche o que está vazio.
 */
export async function gravarDadosDoOrgao(ctx: Contexto, fonte: ContatosDaFonte): Promise<void> {
  const atual = await obterDadosDoOrgao(ctx.orgaoId);
  if (!atual) throw new Error('órgão sem configuração');
  const c = ctx.complemento;
  const escolher = (valorAtual: string | null, novo: string | null | undefined) =>
    ctx.atualizar ? novo || valorAtual : valorAtual || novo || null;
  const redes = fonte.redes ?? {};
  const redesNovas = Object.keys(redes).length > 0 ? redes : null;
  const resultado = await atualizarDadosDoOrgao(ctx.orgaoId, AUTOR, {
    email: escolher(atual.email, c?.email ?? fonte.email),
    telefone: escolher(atual.telefone, c?.telefone ?? fonte.telefone),
    endereco: escolher(atual.endereco, c?.endereco ?? fonte.endereco),
    horarioAtendimento: escolher(atual.horarioAtendimento, c?.horarioAtendimento),
    sessoesOrdinarias: escolher(atual.sessoesOrdinarias, c?.sessoesOrdinarias),
    textoSobre: escolher(atual.textoSobre, c?.textoSobre ? htmlParaOEditor(c.textoSobre) : null),
    redes: ctx.atualizar ? { ...(atual.redes ?? {}), ...redes } : (atual.redes ?? redesNovas),
    encarregadoNome: escolher(atual.encarregadoNome, c?.encarregado?.nome),
    encarregadoEmail: escolher(atual.encarregadoEmail, c?.encarregado?.email),
  });
  anotar(ctx, 'Dados da Câmara', 'contatos', resultado, false);
  if (!c) ctx.relatorio.avisar('Sem complemento para este órgão: horário, sessões, "Sobre" e encarregado ficam para o painel');
}

// --- Vereadores e Mesa ----------------------------------------------------------

export interface VereadorDaFonte {
  /** Nome parlamentar (como aparece no portal). */
  nome: string;
  partido: string | null;
  /** HTML ou texto; o painel limpa. */
  biografia: string | null;
  email: string | null;
  telefone: string | null;
  /** Endereço da foto no site antigo. */
  foto: string | null;
  ativo: boolean;
}

export interface VereadorCadastrado {
  id: string;
  nome: string;
}

export function slugDoVereador(nome: string): string {
  return gerarSlug(nome, 80);
}

/** Vereadores do órgão pelo endereço (slug). */
export async function vereadoresCadastrados(ctx: Contexto): Promise<Map<string, VereadorCadastrado>> {
  const cadastrados = await comOrgao(ctx.orgaoId, (tx) => tx.vereador.findMany({ select: { id: true, slug: true, nome: true } }));
  return new Map(cadastrados.map((vereador) => [vereador.slug, { id: vereador.id, nome: vereador.nome }]));
}

/** Grava os vereadores em ordem alfabética; devolve todos os cadastrados, pelo slug. */
export async function gravarVereadores(ctx: Contexto, vereadores: VereadorDaFonte[]): Promise<Map<string, VereadorCadastrado>> {
  const grupo = 'Vereadores';
  const cadastrados = await comOrgao(ctx.orgaoId, (tx) => tx.vereador.findMany({ select: { id: true, slug: true, fotoArquivoId: true } }));
  const porSlug = new Map(cadastrados.map((vereador) => [vereador.slug, vereador]));
  const ordenados = [...vereadores].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  for (const [ordem, vereador] of ordenados.entries()) {
    const slug = slugDoVereador(vereador.nome);
    const existente = porSlug.get(slug);
    if (existente && !ctx.atualizar) {
      ctx.relatorio.contar(grupo, 'existentes');
      continue;
    }
    const fotoArquivoId = existente?.fotoArquivoId ?? (vereador.foto ? await guardarImagem(ctx, vereador.foto, slug) : null);
    const dados: DadosDoVereador = {
      nome: vereador.nome,
      slug,
      partido: vereador.partido,
      biografia: vereador.biografia,
      email: vereador.email,
      telefone: vereador.telefone,
      gabinete: null,
      fotoArquivoId,
      ativo: vereador.ativo,
      ordem,
    };
    const resultado = existente
      ? await atualizarVereador(ctx.orgaoId, AUTOR, existente.id, dados)
      : await criarVereador(ctx.orgaoId, AUTOR, dados);
    anotar(ctx, grupo, vereador.nome, resultado, !existente);
    if (!vereador.ativo) ctx.relatorio.avisar('Vereadores com mandato na legislatura, mas inativos na origem (ficam só no painel)', vereador.nome);
    if (!vereador.biografia) ctx.relatorio.avisar('Vereadores sem biografia no site antigo', vereador.nome);
  }
  return vereadoresCadastrados(ctx);
}

export interface MembroDaMesaDaFonte {
  vereador: VereadorCadastrado;
  /** Texto livre, como na origem (ex.: "Presidente", "1º Secretário"). */
  cargo: string;
  /** Ex.: "Biênio 2025–2026". */
  mandato: string | null;
}

/** Grava a Mesa na ordem recebida (a primeira posição aparece primeiro no portal). */
export async function gravarMesa(ctx: Contexto, membros: MembroDaMesaDaFonte[]): Promise<void> {
  const grupo = 'Mesa Diretora';
  for (const [ordem, membro] of membros.entries()) {
    const atual = await comOrgao(ctx.orgaoId, (tx) =>
      tx.membroMesaDiretora.findFirst({ where: { vereadorId: membro.vereador.id }, select: { id: true } }),
    );
    if (atual && !ctx.atualizar) {
      ctx.relatorio.contar(grupo, 'existentes');
      continue;
    }
    const dados = { cargo: ordinalConcordante(membro.cargo), mandato: membro.mandato, ordem };
    const resultado = atual
      ? await alterarCargoNaMesa(ctx.orgaoId, AUTOR, atual.id, dados)
      : await incluirNaMesa(ctx.orgaoId, AUTOR, membro.vereador.id, dados);
    anotar(ctx, grupo, `${membro.cargo}: ${membro.vereador.nome}`, resultado, !atual);
  }
}

// --- Comissões ----------------------------------------------------------------

/** Função na comissão pelo cargo escrito na origem; cargo que o portal não tem: `null`. */
export function funcaoNaComissao(cargo: string): FuncaoComissao | null {
  const texto = cargo.toLowerCase();
  if (texto.includes('vice')) return 'VICE_PRESIDENTE';
  if (texto.includes('presid')) return 'PRESIDENTE';
  if (texto.includes('relator')) return 'RELATOR';
  if (texto.includes('membro')) return 'MEMBRO';
  return null;
}

export interface ComissaoDaFonte {
  nome: string;
  descricao: string | null;
  membros: { vereador: VereadorCadastrado; funcao: FuncaoComissao }[];
}

/** Grava as comissões (ativas, em ordem alfabética) e os membros de cada uma. */
export async function gravarComissoes(ctx: Contexto, comissoes: ComissaoDaFonte[]): Promise<void> {
  const grupo = 'Comissões';
  const cadastradas = await comOrgao(ctx.orgaoId, (tx) => tx.comissao.findMany({ select: { id: true, slug: true } }));
  const porSlug = new Map(cadastradas.map((comissao) => [comissao.slug, comissao.id]));
  const ordenadas = [...comissoes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  for (const [ordem, comissao] of ordenadas.entries()) {
    const slug = gerarSlug(comissao.nome, 80);
    let gravada = porSlug.get(slug) ?? null;
    const dados = { nome: comissao.nome, descricao: comissao.descricao, ativa: true, ordem };
    if (!gravada) {
      const resultado = await criarComissao(ctx.orgaoId, AUTOR, { ...dados, slug });
      if (anotar(ctx, grupo, comissao.nome, resultado, true) && resultado.ok) gravada = resultado.id;
    } else if (ctx.atualizar) {
      anotar(ctx, grupo, comissao.nome, await atualizarComissao(ctx.orgaoId, AUTOR, gravada, dados), false);
    } else {
      ctx.relatorio.contar(grupo, 'existentes');
    }
    if (!gravada) continue;
    const comissaoId = gravada;
    for (const membro of comissao.membros) {
      const atual = await comOrgao(ctx.orgaoId, (tx) =>
        tx.membroComissao.findUnique({ where: { comissaoId_vereadorId: { comissaoId, vereadorId: membro.vereador.id } }, select: { funcao: true } }),
      );
      if (atual && !ctx.atualizar) {
        ctx.relatorio.contar('Membros das comissões', 'existentes');
        continue;
      }
      const resultado = atual
        ? await alterarFuncaoNaComissao(ctx.orgaoId, AUTOR, comissaoId, membro.vereador.id, membro.funcao)
        : await incluirNaComissao(ctx.orgaoId, AUTOR, comissaoId, membro.vereador.id, membro.funcao);
      anotar(ctx, 'Membros das comissões', `${membro.vereador.nome} em ${comissao.nome}`, resultado, !atual);
    }
  }
}

// --- Notícias -----------------------------------------------------------------

export interface NoticiaDaFonte {
  titulo: string;
  resumo: string | null;
  /** HTML do corpo; o painel limpa (só o que a vitrine desenha). */
  conteudo: string;
  publicadaEm: Date | null;
  /** Endereço da imagem principal no site antigo. */
  imagem: string | null;
  /** Legenda da imagem no site antigo (vira a descrição, eMAG). */
  legenda: string | null;
}

export async function gravarNoticias(ctx: Contexto, noticias: NoticiaDaFonte[]): Promise<void> {
  const grupo = 'Notícias';
  const cadastradas = await comOrgao(ctx.orgaoId, (tx) => tx.noticia.findMany({ select: { id: true, slug: true, imagemArquivoId: true } }));
  const porSlug = new Map(cadastradas.map((noticia) => [noticia.slug, noticia]));
  for (const noticia of noticias) {
    const slug = gerarSlug(noticia.titulo, 80);
    const existente = porSlug.get(slug);
    if (existente && !ctx.atualizar) {
      ctx.relatorio.contar(grupo, 'existentes');
      continue;
    }
    if (!noticia.publicadaEm) ctx.relatorio.avisar('Notícias sem data de publicação no site antigo (ficam com a data de hoje)', noticia.titulo);
    const imagemArquivoId = existente?.imagemArquivoId ?? (noticia.imagem ? await guardarImagem(ctx, noticia.imagem, slug) : null);
    // A vitrine mostra a descrição como legenda: a do site, a escrita no complemento ou, sem as duas, o título.
    const descricaoDaImagem = noticia.legenda ?? ctx.complemento?.imagensDasNoticias?.[slug] ?? null;
    if (imagemArquivoId && !descricaoDaImagem) {
      ctx.relatorio.avisar('Notícias cuja imagem ficou com o título como descrição (o site antigo não tinha legenda): revisar no painel', noticia.titulo);
    }
    const dados: DadosDaNoticia = {
      titulo: noticia.titulo,
      slug,
      resumo: noticia.resumo,
      conteudo: noticia.conteudo,
      autor: null,
      categoriaId: null,
      status: 'PUBLICADA',
      publicadaEm: noticia.publicadaEm ?? new Date(),
      imagemArquivoId,
      imagemDescricao: imagemArquivoId ? (descricaoDaImagem ?? noticia.titulo) : null,
      creditoImagem: null,
    };
    const resultado = existente
      ? await atualizarNoticia(ctx.orgaoId, AUTOR, existente.id, dados)
      : await criarNoticia(ctx.orgaoId, AUTOR, dados);
    if (anotar(ctx, grupo, noticia.titulo, resultado, !existente) && resultado.ok) porSlug.set(slug, { id: resultado.id, slug, imagemArquivoId });
  }
}

// --- Agenda -------------------------------------------------------------------

/** Grava os eventos; o mesmo título no mesmo instante conta como o mesmo evento. */
export async function gravarEventos(ctx: Contexto, grupo: string, eventos: DadosDoEvento[]): Promise<void> {
  const cadastrados = await comOrgao(ctx.orgaoId, (tx) => tx.evento.findMany({ select: { id: true, titulo: true, inicio: true } }));
  const porChave = new Map(cadastrados.map((evento) => [`${evento.titulo}|${evento.inicio.toISOString()}`, evento.id]));
  for (const evento of eventos) {
    const chave = `${evento.titulo}|${evento.inicio.toISOString()}`;
    const existente = porChave.get(chave);
    if (existente && !ctx.atualizar) {
      ctx.relatorio.contar(grupo, 'existentes');
      continue;
    }
    const resultado = existente
      ? await atualizarEvento(ctx.orgaoId, AUTOR, existente, evento)
      : await criarEvento(ctx.orgaoId, AUTOR, evento);
    if (anotar(ctx, grupo, evento.titulo, resultado, !existente) && resultado.ok) porChave.set(chave, resultado.id);
  }
}

/** Os eventos anunciados que o complemento traz (ex.: sessão marcada em notícia). */
export function eventosDoComplemento(ctx: Contexto, localPadrao: string | null): DadosDoEvento[] {
  return (ctx.complemento?.eventos ?? []).flatMap((evento) => {
    const inicio = instanteNoFuso(evento.inicio, ctx.fuso);
    if (!inicio) return [];
    return [
      {
        titulo: evento.titulo,
        tipo: evento.tipo,
        descricao: evento.descricao,
        inicio,
        fim: null,
        local: evento.local ?? localPadrao,
        linkTransmissao: null,
        publicado: true,
      },
    ];
  });
}

// --- Documentos ---------------------------------------------------------------

/** Tipo de documento pelo nome, criado na primeira vez (com registro no histórico). */
export async function tipoDeDocumento(ctx: Contexto, nome: string): Promise<string> {
  return lembrar(ctx, `tipo:${nome.toLowerCase()}`, async () => {
    const existente = await comOrgao(ctx.orgaoId, (tx) =>
      tx.tipoDocumento.findFirst({ where: { nome: { equals: nome, mode: 'insensitive' } }, select: { id: true } }),
    );
    if (existente) return existente.id;
    const resultado = await salvarTipoDeDocumento(ctx.orgaoId, AUTOR, { nome, slug: gerarSlug(nome, 80) });
    if (!resultado.ok) throw new Error(`não deu para criar o tipo de documento "${nome}" (${resultado.erro})`);
    ctx.relatorio.contar('Tipos de documento', 'criados');
    return resultado.id;
  });
}

export interface DocumentoDaFonte {
  /** Nome do tipo no portal (ex.: "Lei Ordinária", "Ata de Sessão Ordinária"). */
  tipo: string;
  numero: number;
  ano: number;
  ementa: string;
  /** Data do documento, AAAA-MM-DD. */
  data: string;
  autoria: string | null;
  situacao: string | null;
  /** Texto integral no site de origem. */
  url: string | null;
  /** Como aparece no relatório (padrão: tipo número/ano). */
  rotulo?: string;
}

/**
 * Grava os documentos (um por tipo, ano e número: o repetido na origem fica de fora) com o
 * formato e o tamanho do arquivo de origem.
 */
export async function gravarDocumentos(ctx: Contexto, grupo: string, documentos: DocumentoDaFonte[]): Promise<void> {
  const vistos = new Set<string>();
  const unicos = documentos.filter((documento) => {
    const chave = `${documento.tipo.toLowerCase()}|${documento.ano}|${documento.numero}`;
    if (vistos.has(chave)) {
      ctx.relatorio.avisar(`${grupo}: repetidos no site antigo (só o primeiro foi importado)`, documento.rotulo ?? `${documento.tipo} ${documento.numero}/${documento.ano}`);
      return false;
    }
    vistos.add(chave);
    return true;
  });
  const origens = await arquivosDe(ctx, unicos.flatMap((documento) => (documento.url ? [documento.url] : [])));
  for (const documento of unicos) {
    const tipoId = await tipoDeDocumento(ctx, documento.tipo);
    const rotulo = documento.rotulo ?? `${documento.tipo} ${documento.numero}/${documento.ano}`;
    const existente = await comOrgao(ctx.orgaoId, (tx) =>
      tx.documentoLegislativo.findFirst({ where: { tipoId, ano: documento.ano, numero: documento.numero }, select: { id: true, arquivoId: true } }),
    );
    if (existente && !ctx.atualizar) {
      ctx.relatorio.contar(grupo, 'existentes');
      continue;
    }
    const dados: DadosDoDocumento = {
      tipoId,
      numero: documento.numero,
      ano: documento.ano,
      ementa: documento.ementa,
      data: dataCivil(documento.data),
      autoria: documento.autoria,
      situacao: documento.situacao,
      arquivoId: existente?.arquivoId ?? null,
      arquivoUrl: documento.url,
      publicado: true,
    };
    const resultado = existente
      ? await atualizarDocumento(ctx.orgaoId, AUTOR, existente.id, dados)
      : await criarDocumento(ctx.orgaoId, AUTOR, dados);
    if (!anotar(ctx, grupo, rotulo, resultado, !existente) || !resultado.ok || !documento.url) continue;
    const id = resultado.id;
    const url = documento.url;
    const origem = origens.get(url);
    await comOrgao(ctx.orgaoId, (tx) =>
      tx.documentoLegislativo.update({
        where: { id },
        data: { arquivoFormato: origem?.formato ?? formatoDoArquivo(null, url), arquivoBytes: origem?.bytes ?? null },
      }),
    );
  }
}

// --- Transparência --------------------------------------------------------------

export type ItemNovo = Omit<DadosDoItemDeTransparencia, 'arquivoId' | 'ordem' | 'publicado'> & { url: string };

/** Grava os itens (um por endereço) com o formato e o tamanho do arquivo de origem. */
export async function gravarTransparencia(ctx: Contexto, grupo: string, itens: ItemNovo[]): Promise<void> {
  const unicos = [...new Map(itens.map((item) => [item.url, item])).values()];
  const cadastrados = new Map(
    (await comOrgao(ctx.orgaoId, (tx) => tx.itemTransparencia.findMany({ where: { url: { not: null } }, select: { id: true, url: true } }))).map(
      (item) => [item.url ?? '', item.id],
    ),
  );
  const origens = await arquivosDe(ctx, unicos.map((item) => item.url));
  for (const item of unicos) {
    const existente = cadastrados.get(item.url);
    if (existente && !ctx.atualizar) {
      ctx.relatorio.contar(grupo, 'existentes');
      continue;
    }
    const dados: DadosDoItemDeTransparencia = { ...item, titulo: item.titulo.slice(0, 300), arquivoId: null, ordem: 0, publicado: true };
    const resultado = existente
      ? await atualizarItemDeTransparencia(ctx.orgaoId, AUTOR, existente, dados)
      : await criarItemDeTransparencia(ctx.orgaoId, AUTOR, dados);
    if (!anotar(ctx, grupo, item.titulo, resultado, !existente) || !resultado.ok) continue;
    const id = resultado.id;
    const origem = origens.get(item.url);
    await comOrgao(ctx.orgaoId, (tx) =>
      tx.itemTransparencia.update({ where: { id }, data: { formato: origem?.formato ?? null, bytes: origem?.bytes ?? null } }),
    );
  }
}

// --- Manutenção ---------------------------------------------------------------

/**
 * Aplica as descrições de imagem do complemento às notícias já gravadas (sem ir ao site antigo).
 * Só troca a descrição que ainda é a provisória (o título): a que a Câmara já escreveu fica.
 */
export async function aplicarLegendas(ctx: Contexto): Promise<void> {
  const grupo = 'Descrições de imagem';
  for (const [slug, descricao] of Object.entries(ctx.complemento?.imagensDasNoticias ?? {})) {
    const noticia = await comOrgao(ctx.orgaoId, (tx) =>
      tx.noticia.findFirst({
        where: { slug },
        select: {
          id: true,
          titulo: true,
          slug: true,
          resumo: true,
          conteudo: true,
          autor: true,
          categoriaId: true,
          status: true,
          publicadaEm: true,
          imagemArquivoId: true,
          imagemDescricao: true,
          creditoImagem: true,
        },
      }),
    );
    if (!noticia?.imagemArquivoId) {
      ctx.relatorio.avisar(`${grupo}: notícia com imagem não encontrada pelo endereço`, slug);
      continue;
    }
    if (noticia.imagemDescricao === descricao || (noticia.imagemDescricao !== noticia.titulo && !ctx.atualizar)) {
      ctx.relatorio.contar(grupo, 'existentes');
      continue;
    }
    const { id, ...atuais } = noticia;
    anotar(ctx, grupo, noticia.titulo, await atualizarNoticia(ctx.orgaoId, AUTOR, id, { ...atuais, imagemDescricao: descricao }), false);
  }
}

/**
 * Completa formato e tamanho dos links para o site antigo que ficaram sem (servidor fora do ar
 * na hora, ou que só informa o tamanho de outro jeito), sem reimportar nada.
 */
export async function completarTamanhos(ctx: Contexto): Promise<void> {
  const doSite = { contains: ctx.hostDoPortal };
  const documentos = await comOrgao(ctx.orgaoId, (tx) =>
    tx.documentoLegislativo.findMany({
      where: { arquivoId: null, arquivoUrl: doSite, OR: [{ arquivoFormato: null }, { arquivoBytes: null }] },
      select: { id: true, arquivoUrl: true },
    }),
  );
  const itens = await comOrgao(ctx.orgaoId, (tx) =>
    tx.itemTransparencia.findMany({
      where: { arquivoId: null, url: doSite, OR: [{ formato: null }, { bytes: null }] },
      select: { id: true, url: true },
    }),
  );
  const origens = await arquivosDe(ctx, [...documentos.map((documento) => documento.arquivoUrl ?? ''), ...itens.map((item) => item.url ?? '')]);
  for (const documento of documentos) {
    const origem = origens.get(documento.arquivoUrl ?? '');
    if (!origem?.formato) continue;
    await comOrgao(ctx.orgaoId, (tx) =>
      tx.documentoLegislativo.update({ where: { id: documento.id }, data: { arquivoFormato: origem.formato, arquivoBytes: origem.bytes } }),
    );
    ctx.relatorio.contar('Formato e tamanho completados', 'atualizados');
  }
  for (const item of itens) {
    const origem = origens.get(item.url ?? '');
    if (!origem?.formato) continue;
    await comOrgao(ctx.orgaoId, (tx) => tx.itemTransparencia.update({ where: { id: item.id }, data: { formato: origem.formato, bytes: origem.bytes } }));
    ctx.relatorio.contar('Formato e tamanho completados', 'atualizados');
  }
}

// --- Linha de comando -------------------------------------------------------------

export function enderecoDoSite(valor: string | undefined, opcao: string): string {
  const endereco = valor?.trim().replace(/\/+$/, '');
  if (!endereco || !/^https:\/\/[^/]+$/i.test(endereco)) throw new Error(`Informe --${opcao} com o endereço https do site (sem caminho).`);
  return endereco;
}

export function anoDaOpcao(valor: string | undefined, padrao: number | null): number | null {
  if (valor === undefined) return padrao;
  const ano = Number(valor);
  if (!Number.isInteger(ano) || ano < 1900 || ano > 2100) throw new Error(`Ano inválido: ${valor}`);
  return ano;
}

/** O contexto da execução para o órgão (pelo slug) e o site antigo. */
export async function criarContexto(opcoes: { slug: string | undefined; portal: string; atualizar: boolean; tamanhos: boolean }): Promise<Contexto> {
  const slug = opcoes.slug?.trim();
  if (!slug) throw new Error('Informe --orgao com o endereço (slug) do órgão no SaaS, ex.: --orgao pocone');
  const orgao = await obterPrisma().organization.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (!orgao) throw new Error(`Órgão "${slug}" não encontrado. Implante-o antes pelo Super Admin.`);
  const config = await comOrgao(orgao.id, (tx) => tx.orgaoConfig.findUnique({ where: { orgaoId: orgao.id }, select: { uf: true } }));
  console.log(`Importando para ${orgao.name} (${slug}) de ${opcoes.portal}${opcoes.atualizar ? ', atualizando o que já existe' : ''}.`);
  return {
    orgaoId: orgao.id,
    slug,
    fuso: fusoDaUf(config?.uf ?? ''),
    portal: opcoes.portal,
    hostDoPortal: new URL(opcoes.portal).host,
    atualizar: opcoes.atualizar,
    tamanhos: opcoes.tamanhos,
    complemento: COMPLEMENTOS[slug] ?? null,
    relatorio: new Relatorio(),
    memoria: new Map(),
  };
}

/** Roda as partes escolhidas (todas, sem --so), na ordem de `todas`, e imprime o relatório. */
export async function executarPartes<P extends string, C extends Contexto>(
  ctx: C,
  todas: readonly P[],
  so: string | undefined,
  importadores: Record<P, (ctx: C) => Promise<void>>,
): Promise<void> {
  const escolhidas = so ? so.split(',').map((parte) => parte.trim()) : [...todas];
  const desconhecidas = escolhidas.filter((parte) => !(todas as readonly string[]).includes(parte));
  if (desconhecidas.length) throw new Error(`Partes desconhecidas: ${desconhecidas.join(', ')}. Use: ${todas.join(', ')}`);
  for (const parte of todas.filter((item) => escolhidas.includes(item))) {
    const inicio = Date.now();
    console.log(`→ ${parte}`);
    try {
      await importadores[parte](ctx);
    } catch (erro) {
      ctx.relatorio.avisar('Partes interrompidas por erro', `${parte}: ${mensagem(erro)}`);
      console.error(`   erro em ${parte}: ${mensagem(erro)}`);
    }
    console.log(`   ${((Date.now() - inicio) / 1000).toFixed(1)} s`);
  }
  ctx.relatorio.imprimir();
}

/** Roda a função principal de um script de importação, fechando a conexão com o banco no fim. */
export function rodar(principal: () => Promise<void>): void {
  principal()
    .catch((erro) => {
      console.error(mensagem(erro));
      process.exitCode = 1;
    })
    .finally(() => obterPrisma().$disconnect());
}
