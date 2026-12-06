import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  atualizarNoticia,
  bibliotecaDeImagens,
  imagensPorChave,
  comOrgao,
  criarNoticia,
  type DadosDaNoticia,
  type DadosDoArquivo,
  implantarOrgao,
  listarNoticiasPublicadas,
  obterArquivo,
  obterNoticiaDoPainel,
  obterNoticiaPublicada,
  obterPrisma,
  obterPrismaPlataforma,
  registrarArquivo,
} from '../src';

const A = 'orgao-arquivos-a';
const B = 'orgao-arquivos-b';
const AUTOR: AutorDaAlteracao = { usuarioId: 'u', nome: 'Pessoa', email: 'p@a.test', ip: null };

function arquivo(chave: string, tipo = 'image/jpeg'): DadosDoArquivo {
  return {
    chave,
    caminho: `x/2026/11/${chave}.jpg`,
    nome: 'foto.jpg',
    nomeOriginal: 'Foto.JPG',
    tipo,
    bytes: 1234,
    largura: 2000,
    altura: 1000,
    variantes: [480, 960, 1600],
  };
}

function noticia(dados: Partial<DadosDaNoticia>): DadosDaNoticia {
  return {
    titulo: 'Notícia com imagem',
    slug: 'com-imagem',
    resumo: null,
    conteudo: 'Texto.',
    autor: null,
    categoriaId: null,
    status: 'RASCUNHO',
    publicadaEm: null,
    imagemArquivoId: null,
    imagemDescricao: null,
    creditoImagem: null,
    ...dados,
  };
}

let fotoDeA = '';
let fotoDeB = '';
let pdfDeA = '';

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '81'],
    [B, '82'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  fotoDeA = (await registrarArquivo(A, 'u', arquivo('foto-de-a'))).id;
  fotoDeB = (await registrarArquivo(B, 'u', arquivo('foto-de-b'))).id;
  pdfDeA = (await registrarArquivo(A, 'u', { ...arquivo('pdf-de-a', 'application/pdf'), largura: null, altura: null, variantes: [] })).id;
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('arquivos', () => {
  it('cada órgão acha só os próprios arquivos pela chave', async () => {
    expect(await obterArquivo(A, 'foto-de-a')).toMatchObject({ nome: 'foto.jpg', tipo: 'image/jpeg', variantes: [480, 960, 1600] });
    expect(await obterArquivo(B, 'foto-de-a')).toBeNull();
  });

  it('o painel só insere e lê: não altera nem apaga um arquivo registrado', async () => {
    await expect(comOrgao(A, (tx) => tx.arquivo.updateMany({ data: { nome: 'outro.jpg' } }))).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.arquivo.deleteMany())).rejects.toThrow(/permission denied/i);
  });
});

describe('imagem da notícia', () => {
  it('não aceita imagem de outro órgão, PDF no lugar de imagem nem imagem sem descrição', async () => {
    expect(await criarNoticia(A, AUTOR, noticia({ imagemArquivoId: fotoDeB, imagemDescricao: 'x' }))).toEqual({
      ok: false,
      erro: 'imagem-inexistente',
    });
    expect(await criarNoticia(A, AUTOR, noticia({ imagemArquivoId: pdfDeA, imagemDescricao: 'x' }))).toEqual({
      ok: false,
      erro: 'imagem-inexistente',
    });
    expect(await criarNoticia(A, AUTOR, noticia({ imagemArquivoId: fotoDeA, imagemDescricao: '  ' }))).toEqual({
      ok: false,
      erro: 'descricao-da-imagem',
    });
  });

  it('com imagem e descrição, a vitrine recebe o que precisa para o srcset', async () => {
    const criada = await criarNoticia(
      A,
      AUTOR,
      noticia({
        imagemArquivoId: fotoDeA,
        imagemDescricao: 'Plenário lotado durante a sessão',
        creditoImagem: 'Foto: Assessoria',
        status: 'PUBLICADA',
        publicadaEm: new Date(Date.now() - 60_000),
      }),
    );
    if (!criada.ok) throw new Error(`não criou: ${criada.erro}`);

    const [resumo] = (await listarNoticiasPublicadas(A)).itens;
    expect(resumo?.imagemArquivo).toEqual({ chave: 'foto-de-a', nome: 'foto.jpg', largura: 2000, altura: 1000, variantes: [480, 960, 1600] });
    expect((await obterNoticiaPublicada(A, 'com-imagem'))?.imagemArquivo?.chave).toBe('foto-de-a');
    expect((await obterNoticiaDoPainel(A, criada.id))?.imagemArquivo?.id).toBe(fotoDeA);

    // Tirar a imagem: a notícia continua, sem imagem, e a auditoria registra a troca.
    const semImagem = await atualizarNoticia(
      A,
      AUTOR,
      criada.id,
      noticia({ status: 'PUBLICADA', publicadaEm: new Date(Date.now() - 60_000) }),
    );
    expect(semImagem.ok).toBe(true);
    expect((await obterNoticiaPublicada(A, 'com-imagem'))?.imagemArquivo).toBeNull();
    const registro = await comOrgao(A, (tx) => tx.auditoria.findFirst({ where: { acao: 'noticia.alterada' } }));
    expect(registro?.antes).toMatchObject({ imagemArquivoId: fotoDeA, imagemDescricao: 'Plenário lotado durante a sessão' });
  });
});

describe('imagens dos blocos (Fase 6c)', () => {
  it('pelas chaves, só imagens do próprio órgão', async () => {
    const achadas = await imagensPorChave(A, ['foto-de-a', 'foto-de-b', 'pdf-de-a', 'nao-existe', 'foto-de-a']);
    expect([...achadas.keys()]).toEqual(['foto-de-a']);
    expect(achadas.get('foto-de-a')).toEqual({ chave: 'foto-de-a', nome: 'foto.jpg', largura: 2000, altura: 1000, variantes: [480, 960, 1600] });
    expect((await imagensPorChave(A, [])).size).toBe(0);
  });

  it('a biblioteca do construtor lista só as imagens do órgão, com busca pelo nome', async () => {
    const { itens, total } = await bibliotecaDeImagens(A);
    expect(total).toBe(1);
    expect(itens.map((imagem) => imagem.chave)).toEqual(['foto-de-a']);
    expect((await bibliotecaDeImagens(A, { busca: 'FOTO' })).total).toBe(1);
    expect((await bibliotecaDeImagens(A, { busca: 'sessão solene' })).total).toBe(0);
    expect((await bibliotecaDeImagens(B)).itens.map((imagem) => imagem.chave)).toEqual(['foto-de-b']);
  });
});
