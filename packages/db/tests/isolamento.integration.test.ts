import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  comOrgao,
  encontrarOrgaoIdPorHost,
  implantarOrgao,
  obterPrisma,
  obterPrismaPlataforma,
} from '../src';

const A = 'orgao-isolamento-a';
const B = 'orgao-isolamento-b';
const VITRINES = 'vitrines.test';

beforeAll(async () => {
  const plataforma = obterPrismaPlataforma();
  await implantarOrgao(plataforma, {
    id: A,
    nome: 'Câmara A',
    slug: 'camara-a',
    cnpj: '00.000.000/0000-11',
    uf: 'MT',
    municipio: 'A',
    hosts: ['www.camara-a.test'],
  });
  await implantarOrgao(plataforma, {
    id: B,
    nome: 'Câmara B',
    slug: 'camara-b',
    cnpj: '00.000.000/0000-12',
    uf: 'MT',
    municipio: 'B',
    hosts: ['www.camara-b.test'],
  });
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('isolamento entre órgãos (RLS)', () => {
  it('a transação de um órgão só enxerga a própria configuração e o próprio contrato', async () => {
    const { configs, contratos } = await comOrgao(A, async (tx) => ({
      configs: await tx.orgaoConfig.findMany(),
      contratos: await tx.contrato.findMany(),
    }));
    expect(configs.map((c) => c.orgaoId)).toEqual([A]);
    expect(contratos.map((c) => c.orgaoId)).toEqual([A]);
  });

  it('não encontra dados de outro órgão nem buscando pelo id', async () => {
    const config = await comOrgao(A, (tx) => tx.orgaoConfig.findUnique({ where: { orgaoId: B } }));
    expect(config).toBeNull();
  });

  it('não altera dados de outro órgão', async () => {
    // `telefone` é uma das colunas que o painel pode alterar (Fase 4d): o RLS é que barra.
    const resultado = await comOrgao(A, (tx) =>
      tx.orgaoConfig.updateMany({ where: { orgaoId: B }, data: { telefone: 'invadido' } }),
    );
    expect(resultado.count).toBe(0);

    const intacta = await obterPrismaPlataforma().orgaoConfig.findUnique({ where: { orgaoId: B } });
    expect(intacta?.telefone).toBeNull();
  });

  it('não move uma linha para outro órgão', async () => {
    const { id } = await comOrgao(A, (tx) =>
      tx.categoriaNoticia.create({ data: { orgaoId: A, nome: 'Avisos', slug: 'avisos-isolamento' }, select: { id: true } }),
    );
    await expect(
      comOrgao(A, (tx) => tx.$executeRaw`UPDATE categoria_noticia SET orgao_id = ${B} WHERE id = ${id}`),
    ).rejects.toThrow(/row-level security/);
  });

  it('o painel não altera identidade nem o órgão da configuração (só os contatos)', async () => {
    await expect(
      comOrgao(A, (tx) => tx.orgaoConfig.update({ where: { orgaoId: A }, data: { cnpj: '99.999.999/9999-99' } })),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      comOrgao(A, (tx) => tx.$executeRaw`UPDATE orgao_config SET orgao_id = ${B} WHERE orgao_id = ${A}`),
    ).rejects.toThrow(/permission denied/i);
  });

  it('fora de comOrgao, as tabelas com órgão aparecem vazias', async () => {
    expect(await obterPrisma().orgaoConfig.findMany()).toEqual([]);
    expect(await obterPrisma().contrato.findMany()).toEqual([]);
  });

  it('o órgão não fica preso à conexão depois da transação', async () => {
    await comOrgao(A, (tx) => tx.orgaoConfig.findMany());
    expect(await obterPrisma().orgaoConfig.findMany()).toEqual([]);
  });

  it('o papel da aplicação não grava contrato nem domínio', async () => {
    await expect(
      comOrgao(A, (tx) => tx.contrato.updateMany({ data: { status: 'ENCERRADO' } })),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      obterPrisma().dominio.create({ data: { orgaoId: A, host: 'invasor.test' } }),
    ).rejects.toThrow(/permission denied/i);
  });

  it('o Super Admin enxerga todos os órgãos', async () => {
    const configs = await obterPrismaPlataforma().orgaoConfig.findMany({
      where: { orgaoId: { in: [A, B] } },
      orderBy: { orgaoId: 'asc' },
    });
    expect(configs.map((c) => c.orgaoId)).toEqual([A, B]);
  });
});

describe('resolução do órgão pelo host', () => {
  it('pelo endereço padrão (slug)', async () => {
    expect(await encontrarOrgaoIdPorHost(`camara-a.${VITRINES}`, VITRINES)).toBe(A);
  });

  it('pelo domínio próprio', async () => {
    expect(await encontrarOrgaoIdPorHost('www.camara-b.test', VITRINES)).toBe(B);
  });

  it('host desconhecido não resolve', async () => {
    expect(await encontrarOrgaoIdPorHost('desconhecido.test', VITRINES)).toBeNull();
    expect(await encontrarOrgaoIdPorHost(`camara-z.${VITRINES}`, VITRINES)).toBeNull();
  });
});
