/**
 * Fase 6d: identidade e tema do órgão (cores e brasão enviado), só pelo Super Admin. O
 * brasão precisa ser imagem do próprio órgão; a vitrine e o painel leem, mas o painel não
 * altera.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  atualizarIdentidadeDoOrgao,
  comOrgao,
  type DadosDoArquivo,
  implantarOrgao,
  obterPrisma,
  obterPrismaPlataforma,
  RESUMO_DA_IMAGEM,
  registrarArquivo,
} from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-identidade-a';
const B = 'orgao-identidade-b';
const EQUIPE: AutorDaAlteracao = { usuarioId: 'u-wws', nome: 'Equipe WWS', email: 'equipe@wws.test', ip: null };
const CORES = { corPrimaria: '#14532d', corDestaque: '#ca8a04' };

function arquivo(chave: string, tipo = 'image/png'): DadosDoArquivo {
  return { chave, caminho: `x/${chave}.png`, nome: 'brasao.png', nomeOriginal: 'Brasão.png', tipo, bytes: 999, largura: 600, altura: 600, variantes: [480] };
}

let imagemDeA = '';
let pdfDeA = '';
let imagemDeB = '';

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '67'],
    [B, '68'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  imagemDeA = (await registrarArquivo(A, 'u', arquivo('identidade-brasao-a'))).id;
  pdfDeA = (await registrarArquivo(A, 'u', { ...arquivo('identidade-pdf-a', 'application/pdf'), largura: null, altura: null, variantes: [] })).id;
  imagemDeB = (await registrarArquivo(B, 'u', arquivo('identidade-brasao-b'))).id;
});

afterAll(async () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('identidade e tema', () => {
  it('grava cores e brasão e registra no histórico do órgão; repetir não muda nada', async () => {
    const p = obterPrismaPlataforma();
    expect(await atualizarIdentidadeDoOrgao(p, A, EQUIPE, { ...CORES, brasaoArquivoId: imagemDeA })).toBe('alterada');
    expect(await p.orgaoConfig.findUnique({ where: { orgaoId: A }, select: { corPrimaria: true, corDestaque: true, brasaoArquivoId: true } })).toEqual({
      ...CORES,
      brasaoArquivoId: imagemDeA,
    });
    const registro = await p.auditoria.findFirst({ where: { orgaoId: A, acao: 'orgao.identidade_alterada' } });
    expect(registro?.resumo).toBe('Equipe WWS alterou a cor primária, a cor de destaque e o brasão');

    expect(await atualizarIdentidadeDoOrgao(p, A, EQUIPE, { ...CORES, brasaoArquivoId: imagemDeA })).toBe('sem-alteracao');
  });

  it('o brasão precisa ser imagem do próprio órgão', async () => {
    const p = obterPrismaPlataforma();
    expect(await atualizarIdentidadeDoOrgao(p, A, EQUIPE, { ...CORES, brasaoArquivoId: imagemDeB })).toBe('brasao-invalido');
    expect(await atualizarIdentidadeDoOrgao(p, A, EQUIPE, { ...CORES, brasaoArquivoId: pdfDeA })).toBe('brasao-invalido');
    expect(await atualizarIdentidadeDoOrgao(p, 'orgao-que-nao-existe', EQUIPE, { ...CORES, brasaoArquivoId: null })).toBe('nao-encontrado');
  });

  it('a vitrine lê o brasão enviado; o painel lê, mas não altera', async () => {
    process.env.DATABASE_URL = URLS_TESTE.vitrine;
    const naVitrine = await comOrgao(A, (tx) =>
      tx.orgaoConfig.findUnique({ where: { orgaoId: A }, select: { brasaoArquivo: { select: RESUMO_DA_IMAGEM } } }),
    );
    expect(naVitrine?.brasaoArquivo).toMatchObject({ chave: 'identidade-brasao-a', variantes: [480] });

    process.env.DATABASE_URL = URLS_TESTE.app;
    await expect(
      comOrgao(A, (tx) => tx.orgaoConfig.update({ where: { orgaoId: A }, data: { brasaoArquivoId: null } })),
    ).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.orgaoConfig.update({ where: { orgaoId: A }, data: { corPrimaria: '#000000' } }))).rejects.toThrow(
      /permission denied/i,
    );
  });
});
