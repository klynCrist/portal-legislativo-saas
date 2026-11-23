/**
 * Fase 4d: vereadores (com foto), Mesa Diretora, comissões e dados do órgão gravados
 * pelo painel. Cada gravação confere as referências no próprio órgão, registra a
 * auditoria e chega à vitrine.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  alterarCargoNaMesa,
  alterarFuncaoNaComissao,
  atualizarComissao,
  atualizarDadosDoOrgao,
  atualizarVereador,
  type AutorDaAlteracao,
  criarComissao,
  criarVereador,
  type DadosDaComissao,
  type DadosDeContatoDoOrgao,
  type DadosDoArquivo,
  type DadosDoVereador,
  excluirComissao,
  excluirVereador,
  implantarOrgao,
  incluirNaComissao,
  incluirNaMesa,
  listarComissoes,
  listarHistorico,
  listarMesaDoPainel,
  listarVereadores,
  listarVereadoresDoPainel,
  obterComissaoDoPainel,
  obterDadosDoOrgao,
  obterMesaDiretora,
  obterPrisma,
  obterPrismaPlataforma,
  obterVereador,
  obterVereadorDoPainel,
  registrarArquivo,
  resumoDosVereadores,
  tirarDaComissao,
  tirarDaMesa,
} from '../src';

const A = 'orgao-parlamentares-a';
const B = 'orgao-parlamentares-b';
const C = 'orgao-parlamentares-c';
const AUTOR: AutorDaAlteracao = { usuarioId: 'u', nome: 'Pessoa Editora', email: 'editora@a.test', ip: '203.0.113.9' };

let fotoDeA = '';
let fotoDeB = '';
let pdfDeA = '';

function arquivo(chave: string, tipo: string): DadosDoArquivo {
  const pdf = tipo === 'application/pdf';
  return {
    chave,
    caminho: `x/2026/11/${chave}.${pdf ? 'pdf' : 'jpg'}`,
    nome: pdf ? 'ata.pdf' : 'foto.jpg',
    nomeOriginal: pdf ? 'Ata.pdf' : 'Foto.jpg',
    tipo,
    bytes: 90 * 1024,
    largura: pdf ? null : 800,
    altura: pdf ? null : 1000,
    variantes: pdf ? [] : [480],
  };
}

function vereador(dados: Partial<DadosDoVereador> = {}): DadosDoVereador {
  return {
    nome: 'Maria Silva',
    slug: 'maria-silva',
    partido: 'PSD',
    biografia: null,
    email: null,
    telefone: null,
    gabinete: null,
    fotoArquivoId: null,
    ativo: true,
    ordem: 0,
    ...dados,
  };
}

function comissao(dados: Partial<DadosDaComissao> & { slug: string }): DadosDaComissao & { slug: string } {
  return { nome: 'Comissão', descricao: null, ativa: true, ordem: 0, ...dados };
}

/** Cria e devolve o id (falha o teste se não criar). */
async function novoVereador(orgaoId: string, dados: Partial<DadosDoVereador>): Promise<string> {
  const resultado = await criarVereador(orgaoId, AUTOR, vereador(dados));
  if (!resultado.ok) throw new Error(`não criou o vereador: ${resultado.erro}`);
  return resultado.id;
}

async function novaComissao(orgaoId: string, dados: Partial<DadosDaComissao> & { slug: string }): Promise<string> {
  const resultado = await criarComissao(orgaoId, AUTOR, comissao(dados));
  if (!resultado.ok) throw new Error(`não criou a comissão: ${resultado.erro}`);
  return resultado.id;
}

async function ultimaAcao(orgaoId: string) {
  const { itens } = await listarHistorico(orgaoId, 1, 1);
  return itens[0];
}

async function totalNoHistorico(orgaoId: string) {
  return (await listarHistorico(orgaoId, 1, 1)).total;
}

/** O registro completo (com `antes`), que a tela de histórico não mostra. */
async function registro(acao: string, entidadeId: string) {
  return obterPrismaPlataforma().auditoria.findFirst({ where: { acao, entidadeId }, orderBy: { criadoEm: 'desc' } });
}

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '93'],
    [B, '94'],
    [C, '95'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  fotoDeA = (await registrarArquivo(A, 'u', arquivo('foto-parlamentares-a', 'image/jpeg'))).id;
  fotoDeB = (await registrarArquivo(B, 'u', arquivo('foto-parlamentares-b', 'image/jpeg'))).id;
  pdfDeA = (await registrarArquivo(A, 'u', arquivo('pdf-parlamentares-a', 'application/pdf'))).id;
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('vereadores no painel', () => {
  it('cadastra com foto, chega à vitrine e sai dela fora do mandato', async () => {
    const dados = vereador({ fotoArquivoId: fotoDeA, biografia: 'Professora.\n\nEleita em 2024.' });
    const criado = await criarVereador(A, AUTOR, dados);
    if (!criado.ok) throw new Error('não criou');
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'vereador.criado', resumo: 'Cadastrou “Maria Silva” em Vereadores' });

    expect((await obterVereador(A, 'maria-silva'))?.fotoArquivo).toMatchObject({ chave: 'foto-parlamentares-a', variantes: [480] });
    expect((await listarVereadores(A)).find((v) => v.slug === 'maria-silva')?.fotoArquivo?.chave).toBe('foto-parlamentares-a');

    await atualizarVereador(A, AUTOR, criado.id, { ...dados, ativo: false });
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'vereador.alterado', resumo: 'Alterou “Maria Silva” em Vereadores' });
    expect(await obterVereador(A, 'maria-silva')).toBeNull();
    const fora = await listarVereadoresDoPainel(A, { situacao: 'fora-do-mandato' });
    expect(fora.itens.map((v) => v.nome)).toEqual(['Maria Silva']);

    // Salvar sem mudar nada não suja o histórico.
    const antes = await totalNoHistorico(A);
    await atualizarVereador(A, AUTOR, criado.id, { ...dados, ativo: false });
    expect(await totalNoHistorico(A)).toBe(antes);
  });

  it('recusa endereço repetido e foto de outro órgão ou que não é imagem', async () => {
    await novoVereador(A, { nome: 'João Souza', slug: 'joao-souza' });
    expect(await criarVereador(A, AUTOR, vereador({ nome: 'João Souza Filho', slug: 'joao-souza' }))).toEqual({
      ok: false,
      erro: 'slug-em-uso',
    });
    // Outro órgão pode usar o mesmo endereço.
    expect((await criarVereador(B, AUTOR, vereador({ nome: 'João Souza', slug: 'joao-souza' }))).ok).toBe(true);
    expect(await criarVereador(A, AUTOR, vereador({ nome: 'Ana', slug: 'ana', fotoArquivoId: fotoDeB }))).toEqual({
      ok: false,
      erro: 'foto-inexistente',
    });
    expect(await criarVereador(A, AUTOR, vereador({ nome: 'Ana', slug: 'ana', fotoArquivoId: pdfDeA }))).toEqual({
      ok: false,
      erro: 'foto-inexistente',
    });
  });

  it('a foto enviada substitui a do conteúdo migrado, que só sai quando pedido', async () => {
    // Conteúdo migrado: foto num endereço externo (gravada pela plataforma, como no seed).
    const { id } = await obterPrismaPlataforma().vereador.create({
      data: { orgaoId: A, nome: 'Carlos Lima', slug: 'carlos-lima', fotoUrl: 'https://fotos.test/carlos.jpg' },
      select: { id: true },
    });
    const dados = vereador({ nome: 'Carlos Lima', slug: 'carlos-lima', partido: 'MDB' });

    await atualizarVereador(A, AUTOR, id, dados);
    expect((await obterVereadorDoPainel(A, id))?.fotoUrl).toBe('https://fotos.test/carlos.jpg');

    await atualizarVereador(A, AUTOR, id, { ...dados, fotoArquivoId: fotoDeA, fotoUrl: null });
    expect(await obterVereadorDoPainel(A, id)).toMatchObject({ fotoUrl: null, fotoArquivo: { chave: 'foto-parlamentares-a' } });
  });

  it('o RLS esconde e protege os vereadores dos outros órgãos', async () => {
    const deB = await novoVereador(B, { nome: 'Pedro de B', slug: 'pedro-de-b' });
    expect(await obterVereadorDoPainel(A, deB)).toBeNull();
    expect(await atualizarVereador(A, AUTOR, deB, vereador({ nome: 'Invadido', slug: 'invadido' }))).toEqual({
      ok: false,
      erro: 'nao-encontrado',
    });
    expect(await excluirVereador(A, AUTOR, deB)).toEqual({ ok: false, erro: 'nao-encontrado' });
    expect((await obterVereadorDoPainel(B, deB))?.nome).toBe('Pedro de B');
    expect((await listarVereadoresDoPainel(A, { situacao: 'todos', busca: 'pedro' })).total).toBe(0);
  });

  it('excluir leva junto o cargo na Mesa e as comissões, e guarda tudo no histórico', async () => {
    const id = await novoVereador(A, { nome: 'Rita Alves', slug: 'rita-alves' });
    const saude = await novaComissao(A, { nome: 'Comissão de Saúde', slug: 'comissao-de-saude' });
    await incluirNaMesa(A, AUTOR, id, { cargo: '2º Secretário', mandato: 'Biênio 2025–2026', ordem: 4 });
    await incluirNaComissao(A, AUTOR, saude, id, 'RELATOR');

    expect(await excluirVereador(A, AUTOR, id)).toEqual({ ok: true, id });
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'vereador.excluido',
      resumo: 'Excluiu “Rita Alves” de Vereadores (saiu também da Mesa Diretora e de 1 comissão)',
    });
    expect((await registro('vereador.excluido', id))?.antes).toMatchObject({
      nome: 'Rita Alves',
      cargoNaMesa: { cargo: '2º Secretário' },
      comissoes: [{ funcao: 'RELATOR', comissao: { nome: 'Comissão de Saúde' } }],
    });
    expect((await listarMesaDoPainel(A)).some((membro) => membro.vereador.id === id)).toBe(false);
    expect((await obterComissaoDoPainel(A, saude))?.membros).toEqual([]);
  });
});

describe('Mesa Diretora no painel', () => {
  it('inclui, altera e tira, na ordem da vitrine e com histórico', async () => {
    const presidente = await novoVereador(A, { nome: 'Beatriz Costa', slug: 'beatriz-costa' });
    const vice = await novoVereador(A, { nome: 'Daniel Rocha', slug: 'daniel-rocha' });
    const cargoDoVice = await incluirNaMesa(A, AUTOR, vice, { cargo: 'Vice-Presidente', mandato: 'Biênio 2025–2026', ordem: 2 });
    await incluirNaMesa(A, AUTOR, presidente, { cargo: 'Presidente', mandato: 'Biênio 2025–2026', ordem: 1 });
    if (!cargoDoVice.ok) throw new Error('não incluiu');
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'mesa_diretora.incluido',
      resumo: 'Incluiu “Beatriz Costa” na Mesa Diretora como Presidente',
    });
    const nomes = new Set(['Beatriz Costa', 'Daniel Rocha']);
    const naVitrine = (await obterMesaDiretora(A)).filter((membro) => nomes.has(membro.vereador.nome));
    expect(naVitrine.map((membro) => [membro.cargo, membro.vereador.nome])).toEqual([
      ['Presidente', 'Beatriz Costa'],
      ['Vice-Presidente', 'Daniel Rocha'],
    ]);

    const novoCargo = { cargo: '1º Vice-Presidente', mandato: 'Biênio 2025–2026', ordem: 2 };
    await alterarCargoNaMesa(A, AUTOR, cargoDoVice.id, novoCargo);
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'mesa_diretora.alterado',
      resumo: 'Alterou “Daniel Rocha” na Mesa Diretora (1º Vice-Presidente)',
    });
    const antes = await totalNoHistorico(A);
    await alterarCargoNaMesa(A, AUTOR, cargoDoVice.id, novoCargo);
    expect(await totalNoHistorico(A)).toBe(antes);

    expect(await tirarDaMesa(A, AUTOR, cargoDoVice.id)).toEqual({ ok: true, id: cargoDoVice.id });
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'mesa_diretora.removido',
      resumo: 'Tirou “Daniel Rocha” da Mesa Diretora (1º Vice-Presidente)',
    });
    expect((await obterMesaDiretora(A)).some((membro) => membro.vereador.nome === 'Daniel Rocha')).toBe(false);
  });

  it('um cargo por vereador, só em exercício e só do próprio órgão', async () => {
    const emExercicio = await novoVereador(A, { nome: 'Eduardo Melo', slug: 'eduardo-melo' });
    const fora = await novoVereador(A, { nome: 'Fábio Antigo', slug: 'fabio-antigo', ativo: false });
    const deB = await novoVereador(B, { nome: 'Gustavo de B', slug: 'gustavo-de-b' });
    const cargo = { cargo: '1º Secretário', mandato: null, ordem: 3 };

    expect((await incluirNaMesa(A, AUTOR, emExercicio, cargo)).ok).toBe(true);
    expect(await incluirNaMesa(A, AUTOR, emExercicio, { ...cargo, cargo: 'Presidente' })).toEqual({ ok: false, erro: 'ja-na-mesa' });
    expect(await incluirNaMesa(A, AUTOR, fora, cargo)).toEqual({ ok: false, erro: 'fora-do-mandato' });
    expect(await incluirNaMesa(A, AUTOR, deB, cargo)).toEqual({ ok: false, erro: 'vereador-inexistente' });
    expect((await listarMesaDoPainel(B)).map((membro) => membro.vereador.nome)).not.toContain('Eduardo Melo');
  });
});

describe('comissões no painel', () => {
  it('cria, inclui membros na ordem das funções e chega à vitrine', async () => {
    const financas = await novaComissao(A, {
      nome: 'Comissão de Finanças e Orçamento',
      slug: 'comissao-de-financas-e-orcamento',
      descricao: 'Analisa o orçamento.',
      ordem: 1,
    });
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'comissao.criada', resumo: 'Criou a comissão “Comissão de Finanças e Orçamento”' });
    const helena = await novoVereador(A, { nome: 'Helena Prado', slug: 'helena-prado' });
    const igor = await novoVereador(A, { nome: 'Igor Nunes', slug: 'igor-nunes' });
    const julia = await novoVereador(A, { nome: 'Júlia Reis', slug: 'julia-reis' });

    await incluirNaComissao(A, AUTOR, financas, julia, 'MEMBRO');
    await incluirNaComissao(A, AUTOR, financas, igor, 'MEMBRO');
    await incluirNaComissao(A, AUTOR, financas, helena, 'PRESIDENTE');
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'membro_comissao.incluido',
      resumo: 'Incluiu “Helena Prado” na comissão “Comissão de Finanças e Orçamento” como presidente',
    });
    // Presidente primeiro; na mesma função, por nome.
    const naVitrine = (await listarComissoes(A)).find((c) => c.slug === 'comissao-de-financas-e-orcamento');
    expect(naVitrine?.membros.map((membro) => [membro.funcao, membro.vereador.nome])).toEqual([
      ['PRESIDENTE', 'Helena Prado'],
      ['MEMBRO', 'Igor Nunes'],
      ['MEMBRO', 'Júlia Reis'],
    ]);

    await alterarFuncaoNaComissao(A, AUTOR, financas, julia, 'RELATOR');
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'membro_comissao.alterado',
      resumo: 'Mudou a função de “Júlia Reis” na comissão “Comissão de Finanças e Orçamento” para relator(a)',
    });
    const antes = await totalNoHistorico(A);
    await alterarFuncaoNaComissao(A, AUTOR, financas, julia, 'RELATOR');
    expect(await totalNoHistorico(A)).toBe(antes);

    await tirarDaComissao(A, AUTOR, financas, igor);
    expect(await ultimaAcao(A)).toMatchObject({
      acao: 'membro_comissao.removido',
      resumo: 'Tirou “Igor Nunes” da comissão “Comissão de Finanças e Orçamento”',
    });
    expect((await obterComissaoDoPainel(A, financas))?.membros.map((membro) => membro.vereador.nome)).toEqual([
      'Helena Prado',
      'Júlia Reis',
    ]);

    // Inativa: sai da vitrine, continua no painel.
    await atualizarComissao(A, AUTOR, financas, { nome: 'Comissão de Finanças e Orçamento', descricao: 'Analisa o orçamento.', ativa: false, ordem: 1 });
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'comissao.alterada' });
    expect((await listarComissoes(A)).some((c) => c.slug === 'comissao-de-financas-e-orcamento')).toBe(false);
  });

  it('nome único por órgão (sem diferença de maiúsculas); renomear não muda o slug', async () => {
    const educacao = await novaComissao(A, { nome: 'Comissão de Educação', slug: 'comissao-de-educacao' });
    expect(await criarComissao(A, AUTOR, comissao({ nome: 'comissão de educação', slug: 'comissao-de-educacao-2' }))).toEqual({
      ok: false,
      erro: 'nome-em-uso',
    });
    expect((await criarComissao(B, AUTOR, comissao({ nome: 'Comissão de Educação', slug: 'comissao-de-educacao' }))).ok).toBe(true);

    await atualizarComissao(A, AUTOR, educacao, { nome: 'Comissão de Educação e Cultura', descricao: null, ativa: true, ordem: 0 });
    expect(await obterComissaoDoPainel(A, educacao)).toMatchObject({ nome: 'Comissão de Educação e Cultura', slug: 'comissao-de-educacao' });
  });

  it('membro só em exercício e só do próprio órgão; a comissão dos outros não aparece', async () => {
    const obras = await novaComissao(A, { nome: 'Comissão de Obras', slug: 'comissao-de-obras' });
    const obrasDeB = await novaComissao(B, { nome: 'Comissão de Obras de B', slug: 'comissao-de-obras-de-b' });
    const fora = await novoVereador(A, { nome: 'Lucas Antigo', slug: 'lucas-antigo', ativo: false });
    const deB = await novoVereador(B, { nome: 'Marcos de B', slug: 'marcos-de-b' });
    const deA = await novoVereador(A, { nome: 'Nina Souza', slug: 'nina-souza' });

    expect(await incluirNaComissao(A, AUTOR, obras, fora, 'MEMBRO')).toEqual({ ok: false, erro: 'fora-do-mandato' });
    expect(await incluirNaComissao(A, AUTOR, obras, deB, 'MEMBRO')).toEqual({ ok: false, erro: 'vereador-inexistente' });
    expect(await incluirNaComissao(A, AUTOR, obrasDeB, deA, 'MEMBRO')).toEqual({ ok: false, erro: 'comissao-inexistente' });
    expect((await incluirNaComissao(A, AUTOR, obras, deA, 'MEMBRO')).ok).toBe(true);
    expect(await incluirNaComissao(A, AUTOR, obras, deA, 'RELATOR')).toEqual({ ok: false, erro: 'ja-na-comissao' });
    expect(await obterComissaoDoPainel(A, obrasDeB)).toBeNull();
    expect(await excluirComissao(A, AUTOR, obrasDeB)).toEqual({ ok: false, erro: 'nao-encontrada' });
  });

  it('excluir a comissão leva os membros e guarda tudo no histórico', async () => {
    const etica = await novaComissao(A, { nome: 'Comissão de Ética', slug: 'comissao-de-etica' });
    const otavio = await novoVereador(A, { nome: 'Otávio Dias', slug: 'otavio-dias' });
    await incluirNaComissao(A, AUTOR, etica, otavio, 'PRESIDENTE');

    expect(await excluirComissao(A, AUTOR, etica)).toEqual({ ok: true, id: etica });
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'comissao.excluida', resumo: 'Excluiu a comissão “Comissão de Ética”' });
    expect((await registro('comissao.excluida', etica))?.antes).toMatchObject({
      nome: 'Comissão de Ética',
      membros: [{ funcao: 'PRESIDENTE', vereador: { nome: 'Otávio Dias' } }],
    });
    expect((await obterVereadorDoPainel(A, otavio))?.comissoes).toEqual([]);
  });

  it('o resumo do início conta só o que aparece no portal', async () => {
    const ativo = await novoVereador(C, { nome: 'Paula Ativa', slug: 'paula-ativa' });
    await novoVereador(C, { nome: 'Quintino Antigo', slug: 'quintino-antigo', ativo: false });
    await incluirNaMesa(C, AUTOR, ativo, { cargo: 'Presidente', mandato: null, ordem: 1 });
    await novaComissao(C, { nome: 'Comissão Permanente', slug: 'comissao-permanente' });
    await novaComissao(C, { nome: 'Comissão Temporária', slug: 'comissao-temporaria', ativa: false });
    expect(await resumoDosVereadores(C)).toEqual({ emExercicio: 1, naMesa: 1, comissoes: 1 });
  });
});

describe('dados do órgão no painel', () => {
  const dados: DadosDeContatoDoOrgao = {
    email: 'contato@camara-a.test',
    telefone: '(65) 3000-0093',
    endereco: 'Rua A, 1, Centro',
    horarioAtendimento: 'Segunda a sexta, das 8h às 14h',
    sessoesOrdinarias: 'Terças-feiras, às 9h',
    textoSobre: 'A Câmara de A.',
    redes: { x: 'https://x.com/camara-a', facebook: 'https://www.facebook.com/camara-a' },
    encarregadoNome: 'Fulana de Tal',
    encarregadoEmail: 'lgpd@camara-a.test',
  };

  it('altera contatos, redes e encarregado, só do próprio órgão, com os campos no histórico', async () => {
    expect(await atualizarDadosDoOrgao(A, AUTOR, dados)).toEqual({ ok: true, id: A });
    expect(await ultimaAcao(A)).toMatchObject({ acao: 'orgao_config.alterado' });
    const lidos = await obterDadosDoOrgao(A);
    expect(lidos).toMatchObject({ telefone: '(65) 3000-0093', encarregadoEmail: 'lgpd@camara-a.test' });
    // Na ordem da vitrine, não na do `jsonb` (que guarda as chaves curtas primeiro).
    expect(Object.keys(lidos?.redes ?? {})).toEqual(['facebook', 'x']);

    // As mesmas redes em outra ordem: nada mudou, nada no histórico.
    const antes = await totalNoHistorico(A);
    await atualizarDadosDoOrgao(A, AUTOR, { ...dados, redes: { facebook: 'https://www.facebook.com/camara-a', x: 'https://x.com/camara-a' } });
    expect(await totalNoHistorico(A)).toBe(antes);

    await atualizarDadosDoOrgao(A, AUTOR, { ...dados, telefone: null, redes: null });
    expect(await ultimaAcao(A)).toMatchObject({ resumo: 'Alterou os dados do órgão: telefone, redes oficiais' });
    expect(await obterDadosDoOrgao(A)).toMatchObject({ telefone: null, redes: null, email: 'contato@camara-a.test' });

    // B não muda.
    expect(await obterDadosDoOrgao(B)).toMatchObject({ telefone: null, encarregadoNome: null });
  });
});
