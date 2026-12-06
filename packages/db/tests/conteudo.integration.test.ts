import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  comOrgao,
  implantarOrgao,
  listarComissoes,
  listarNoticiasPublicadas,
  listarVereadores,
  obterMesaDiretora,
  obterNoticiaPublicada,
  obterPrisma,
  obterPrismaPlataforma,
  obterVereador,
} from '../src';

const C = 'orgao-conteudo-c';
const D = 'orgao-conteudo-d';
const DIA = 24 * 60 * 60 * 1000;

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [C, '31'],
    [D, '32'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }

  const agora = Date.now();
  await p.noticia.createMany({
    data: [
      { orgaoId: C, titulo: 'Antiga', slug: 'antiga', conteudo: '.', status: 'PUBLICADA', publicadaEm: new Date(agora - 3 * DIA) },
      { orgaoId: C, titulo: 'Recente', slug: 'recente', conteudo: '.', status: 'PUBLICADA', publicadaEm: new Date(agora - DIA) },
      { orgaoId: C, titulo: 'Rascunho', slug: 'rascunho', conteudo: '.', status: 'RASCUNHO' },
      { orgaoId: C, titulo: 'Agendada', slug: 'agendada', conteudo: '.', status: 'PUBLICADA', publicadaEm: new Date(agora + DIA) },
      { orgaoId: D, titulo: 'De outro órgão', slug: 'recente', conteudo: '.', status: 'PUBLICADA', publicadaEm: new Date(agora - DIA) },
    ],
  });

  const [ana, bia, caio] = await Promise.all(
    [
      { nome: 'Ana', slug: 'ana', ordem: 1, ativo: true },
      { nome: 'Bia', slug: 'bia', ordem: 2, ativo: true },
      { nome: 'Caio', slug: 'caio', ordem: 3, ativo: false },
    ].map((v) => p.vereador.create({ data: { orgaoId: C, ...v } })),
  );
  await p.membroMesaDiretora.createMany({
    data: [
      { orgaoId: C, vereadorId: ana!.id, cargo: 'Presidente', ordem: 1 },
      { orgaoId: C, vereadorId: caio!.id, cargo: 'Secretário', ordem: 2 },
    ],
  });
  const comissao = await p.comissao.create({ data: { orgaoId: C, nome: 'Finanças', slug: 'financas' } });
  await p.membroComissao.createMany({
    data: [
      { orgaoId: C, comissaoId: comissao.id, vereadorId: bia!.id, funcao: 'MEMBRO' },
      { orgaoId: C, comissaoId: comissao.id, vereadorId: ana!.id, funcao: 'PRESIDENTE' },
      { orgaoId: C, comissaoId: comissao.id, vereadorId: caio!.id, funcao: 'RELATOR' },
    ],
  });
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('notícias na vitrine', () => {
  it('lista só as publicadas com data no passado, da mais recente para a mais antiga', async () => {
    const { itens, total } = await listarNoticiasPublicadas(C);
    expect(itens.map((n) => n.slug)).toEqual(['recente', 'antiga']);
    expect(total).toBe(2);
  });

  it('pagina o resultado', async () => {
    const pagina2 = await listarNoticiasPublicadas(C, 2, 1);
    expect(pagina2.itens.map((n) => n.slug)).toEqual(['antiga']);
    expect(pagina2.totalDePaginas).toBe(2);
  });

  it('rascunho e notícia agendada não abrem', async () => {
    expect(await obterNoticiaPublicada(C, 'rascunho')).toBeNull();
    expect(await obterNoticiaPublicada(C, 'agendada')).toBeNull();
  });

  it('o mesmo slug em outro órgão não se mistura', async () => {
    expect((await obterNoticiaPublicada(C, 'recente'))?.titulo).toBe('Recente');
    expect((await obterNoticiaPublicada(D, 'recente'))?.titulo).toBe('De outro órgão');
    expect((await listarNoticiasPublicadas(D)).total).toBe(1);
  });

  it('o painel grava só nos vereadores do próprio órgão (Fase 4d): o RLS barra os dos outros', async () => {
    await expect(
      comOrgao(C, (tx) => tx.vereador.create({ data: { orgaoId: D, nome: 'Invasor', slug: 'invasor' } })),
    ).rejects.toThrow(/row-level security/);
  });
});

describe('vereadores, mesa e comissões', () => {
  it('lista só os vereadores em mandato, com o cargo na mesa', async () => {
    const vereadores = await listarVereadores(C);
    expect(vereadores.map((v) => [v.nome, v.cargoNaMesa?.cargo ?? null])).toEqual([
      ['Ana', 'Presidente'],
      ['Bia', null],
    ]);
  });

  it('vereador fora do mandato não tem página', async () => {
    expect(await obterVereador(C, 'caio')).toBeNull();
    expect((await obterVereador(C, 'ana'))?.comissoes.map((c) => c.funcao)).toEqual(['PRESIDENTE']);
  });

  it('a mesa e as comissões mostram só quem está em mandato, na ordem das funções', async () => {
    expect((await obterMesaDiretora(C)).map((m) => m.cargo)).toEqual(['Presidente']);
    const [financas] = await listarComissoes(C);
    expect(financas?.membros.map((m) => [m.vereador.nome, m.funcao])).toEqual([
      ['Ana', 'PRESIDENTE'],
      ['Bia', 'MEMBRO'],
    ]);
  });

  it('outro órgão não vê vereadores, mesa nem comissões de C', async () => {
    expect(await listarVereadores(D)).toEqual([]);
    expect(await obterMesaDiretora(D)).toEqual([]);
    expect(await listarComissoes(D)).toEqual([]);
  });
});

/** Maior número de consultas abertas ao mesmo tempo numa mesma conexão do pg enquanto `fn` roda. */
async function maiorSimultaneidade(fn: () => Promise<unknown>): Promise<number> {
  const prototipo = pg.Client.prototype as unknown as { query: (...args: unknown[]) => unknown };
  const original = prototipo.query;
  const abertas = new Map<object, number>();
  let maior = 0;
  prototipo.query = function (this: object, ...args: unknown[]) {
    const resultado = original.apply(this, args);
    if (typeof (resultado as PromiseLike<unknown> | undefined)?.then === 'function') {
      const agora = (abertas.get(this) ?? 0) + 1;
      abertas.set(this, agora);
      maior = Math.max(maior, agora);
      const fechar = () => abertas.set(this, (abertas.get(this) ?? 1) - 1);
      (resultado as PromiseLike<unknown>).then(fechar, fechar);
    }
    return resultado;
  };
  try {
    await fn();
  } finally {
    prototipo.query = original;
  }
  return maior;
}

describe('consultas na transação do órgão', () => {
  it('vão ao banco uma de cada vez, também as relações que o Prisma busca em paralelo (o pg@9 recusa)', async () => {
    // Foto, cargo na mesa e comissões: três relações, cada uma numa consulta da mesma conexão.
    expect(await maiorSimultaneidade(() => obterVereador(C, 'ana'))).toBe(1);
    expect(
      await maiorSimultaneidade(() =>
        comOrgao(C, (tx) => Promise.all([tx.vereador.count(), tx.comissao.count(), tx.noticia.count()])),
      ),
    ).toBe(1);
  });
});
