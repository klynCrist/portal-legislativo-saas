/**
 * Fase 7a: suspensão do contrato. A mudança grava o aviso, põe na fila de e-mail e
 * registra no histórico, numa transação; lembrete e bloqueio não se repetem; avisos e
 * ciências só aceitam inserção; a vitrine lê a situação, mas não os contatos.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type AutorDaAlteracao,
  acessoBloqueado,
  acessoDoOrgao,
  aplicarMudancaDoContrato,
  comOrgao,
  contratosSuspensos,
  destinatariosDoContrato,
  faixaDoContrato,
  implantarOrgao,
  obterPrisma,
  obterPrismaPlataforma,
  registrarCiencia,
} from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-contrato-a';
const B = 'orgao-contrato-b';
const DIA = 86_400_000;
const AUTOR: AutorDaAlteracao = { usuarioId: 'wws-1', nome: 'Equipe WWS', email: 'equipe@wws.test', ip: '203.0.113.9' };
const AGORA = new Date();
const BLOQUEIO = new Date(AGORA.getTime() + 30 * DIA);

const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

function aviso(tipo: 'SUSPENSAO' | 'LEMBRETE', dia: number, chaveUnica: string | null = null) {
  return {
    tipo,
    dia,
    bloqueioEm: BLOQUEIO,
    destinatarios: ['gestor@a.test'],
    assunto: `Aviso ${tipo} ${dia}`,
    texto: 'Texto do aviso.',
    autorNome: 'Equipe WWS',
    chaveUnica,
  };
}

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '75'],
    [B, '76'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  await p.user.create({ data: { id: 'contrato-admin', name: 'Ana Admin', email: 'Ana@A.test' } });
  await p.user.create({ data: { id: 'contrato-membro', name: 'Beto Membro', email: 'beto@a.test' } });
  await p.member.createMany({
    data: [
      { id: 'contrato-m1', organizationId: A, userId: 'contrato-admin', role: 'admin', createdAt: new Date() },
      { id: 'contrato-m2', organizationId: A, userId: 'contrato-membro', role: 'member', createdAt: new Date() },
    ],
  });
});

afterAll(async () => {
  comoPainel();
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('contrato do órgão', () => {
  it('suspender grava o aviso, põe na fila de e-mail e registra no histórico, numa transação', async () => {
    const p = obterPrismaPlataforma();
    const resultado = await aplicarMudancaDoContrato(
      p,
      A,
      AUTOR,
      {
        dados: { status: 'SUSPENSO', suspensoEm: AGORA, bloqueioEm: BLOQUEIO, gestorEmail: 'gestor@a.test' },
        aviso: aviso('SUSPENSAO', 0),
        auditoria: { acao: 'contrato.suspenso', resumo: 'Equipe WWS suspendeu o contrato' },
      },
      AGORA,
    );
    expect(resultado).toBe('feita');

    const contrato = await p.contrato.findFirstOrThrow({ where: { orgaoId: A } });
    expect(contrato).toMatchObject({ status: 'SUSPENSO', gestorEmail: 'gestor@a.test' });
    const avisos = await p.avisoContrato.findMany({ where: { orgaoId: A } });
    expect(avisos).toHaveLength(1);
    const fila = await p.avisoEmail.findMany({ where: { orgaoId: A, tipo: 'AVISO_DE_CONTRATO' } });
    expect(fila.map((item) => item.referenciaId)).toEqual([avisos[0]?.id]);
    const historico = await p.auditoria.findFirstOrThrow({ where: { orgaoId: A, acao: 'contrato.suspenso' } });
    expect(historico.depois).toMatchObject({ status: 'SUSPENSO' });

    // Nada mudou e sem aviso: nem histórico.
    expect(await aplicarMudancaDoContrato(p, A, AUTOR, { dados: { status: 'SUSPENSO' }, auditoria: { acao: 'x', resumo: 'x' } })).toBe(
      'sem-alteracao',
    );
  });

  it('o lembrete do dia não se repete, mesmo com dois painéis no ar', async () => {
    const p = obterPrismaPlataforma();
    const chave = `lembrete-a-10`;
    expect(await aplicarMudancaDoContrato(p, A, AUTOR, { dados: {}, aviso: aviso('LEMBRETE', 10, chave) })).toBe('feita');
    expect(await aplicarMudancaDoContrato(p, A, AUTOR, { dados: {}, aviso: aviso('LEMBRETE', 10, chave) })).toBe('repetida');
    expect(await p.avisoContrato.count({ where: { orgaoId: A, tipo: 'LEMBRETE' } })).toBe(1);

    const [suspenso] = (await contratosSuspensos(p)).filter((c) => c.orgaoId === A);
    expect(suspenso?.avisos.map((a) => [a.tipo, a.dia]).sort()).toEqual([
      ['LEMBRETE', 10],
      ['SUSPENSAO', 0],
    ]);
  });

  it('acesso bloqueado: no fim do prazo, mesmo antes de a situação mudar', async () => {
    expect(acessoBloqueado({ status: 'SUSPENSO', bloqueioEm: BLOQUEIO }, AGORA)).toBe(false);
    expect(acessoBloqueado({ status: 'SUSPENSO', bloqueioEm: BLOQUEIO }, new Date(BLOQUEIO.getTime() + 1))).toBe(true);
    expect(acessoBloqueado({ status: 'ENCERRADO', bloqueioEm: null })).toBe(true);
    expect(acessoBloqueado(null)).toBe(false);
    comoPainel();
    expect(await acessoDoOrgao(A, AGORA)).toEqual({ bloqueado: false, status: 'SUSPENSO' });
    expect(await acessoDoOrgao(A, new Date(BLOQUEIO.getTime() + DIA))).toEqual({ bloqueado: true, status: 'SUSPENSO' });
  });

  it('avisos vão ao gestor, ao fiscal e aos administradores, sem repetir', async () => {
    expect(await destinatariosDoContrato(obterPrismaPlataforma(), A, { gestorEmail: 'gestor@a.test', fiscalEmail: 'GESTOR@a.test ' })).toEqual([
      'gestor@a.test',
      'ana@a.test',
    ]);
  });

  it('faixa e "Estou ciente": registra uma vez, só para aviso do próprio órgão', async () => {
    comoPainel();
    const faixa = await faixaDoContrato(A, 'contrato-admin', AGORA);
    expect(faixa).toMatchObject({ cienteEm: null, aviso: { tipo: 'LEMBRETE' } });
    const usuario = { id: 'contrato-admin', nome: 'Ana Admin', email: 'ana@a.test' };
    const avisoId = faixa?.aviso?.id ?? '';
    expect(await registrarCiencia(A, usuario, avisoId)).toBe('registrada');
    expect(await registrarCiencia(A, usuario, avisoId)).toBe('registrada');
    expect(await obterPrismaPlataforma().cienciaAvisoContrato.count({ where: { avisoId } })).toBe(1);
    expect((await faixaDoContrato(A, 'contrato-admin', AGORA))?.cienteEm).toBeInstanceOf(Date);
    // Pelo outro órgão, o aviso de A não existe.
    expect(await registrarCiencia(B, usuario, avisoId)).toBe('nao-encontrado');
    // Contrato de B ativo: sem faixa. Prazo vencido: sem faixa (já é a página do bloqueio).
    expect(await faixaDoContrato(B, 'contrato-admin', AGORA)).toBeNull();
    expect(await faixaDoContrato(A, 'contrato-admin', new Date(BLOQUEIO.getTime() + 1))).toBeNull();
  });

  it('ninguém altera nem apaga avisos e ciências; o painel não muda o contrato', async () => {
    comoPainel();
    await expect(comOrgao(A, (tx) => tx.avisoContrato.updateMany({ data: { texto: 'outro' } }))).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.avisoContrato.deleteMany())).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.cienciaAvisoContrato.deleteMany())).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.contrato.updateMany({ data: { status: 'ATIVO' } }))).rejects.toThrow(/permission denied/i);
    const p = obterPrismaPlataforma();
    await expect(p.avisoContrato.updateMany({ where: { orgaoId: A }, data: { texto: 'outro' } })).rejects.toThrow(/permission denied/i);
    await expect(p.avisoContrato.deleteMany({ where: { orgaoId: A } })).rejects.toThrow(/permission denied/i);
    await expect(p.cienciaAvisoContrato.deleteMany({ where: { orgaoId: A } })).rejects.toThrow(/permission denied/i);
  });

  it('a vitrine lê a situação do contrato, mas não os contatos nem os avisos', async () => {
    process.env.DATABASE_URL = URLS_TESTE.vitrine;
    try {
      const contrato = await comOrgao(A, (tx) =>
        tx.contrato.findFirst({ orderBy: { criadoEm: 'desc' }, select: { status: true, bloqueioEm: true, ouvidoria: true } }),
      );
      expect(contrato?.status).toBe('SUSPENSO');
      await expect(comOrgao(A, (tx) => tx.contrato.findFirst({ select: { gestorEmail: true } }))).rejects.toThrow(/permission denied/i);
      await expect(comOrgao(A, (tx) => tx.avisoContrato.findMany())).rejects.toThrow(/permission denied/i);
    } finally {
      comoPainel();
    }
  });
});
