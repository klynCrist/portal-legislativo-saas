/**
 * Fase 7a, de ponta a ponta: o Super Admin suspende, o e-mail sai com o texto gravado,
 * o trabalho do prazo manda o lembrete do dia 10 e bloqueia no dia 30; prorrogar dá novo
 * prazo (e bloqueia de novo nele); reativar devolve tudo.
 */
import { type AutorDaAlteracao, implantarOrgao, obterPrisma, obterPrismaPlataforma } from '@portal/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { URLS_TESTE } from '../../../../packages/db/tests/ambiente';
import { mudarStatusDoContrato, processarContratos, prorrogarBloqueioDoContrato } from './contratos';
import { processarAvisos } from './trabalhador';
import type { MensagemDeAviso, Transporte } from './transporte';

const ORGAO = 'orgao-prazo-a';
const DIA = 86_400_000;
const AUTOR: AutorDaAlteracao = { usuarioId: 'wws-1', nome: 'Equipe WWS', email: 'equipe@wws.test', ip: null };
const INICIO = new Date();
const depois = (dias: number) => new Date(INICIO.getTime() + dias * DIA);

function transporteDeTeste(): Transporte & { enviadas: MensagemDeAviso[] } {
  const enviadas: MensagemDeAviso[] = [];
  return {
    enviadas,
    async enviar(mensagem) {
      enviadas.push(mensagem);
      return { aceitos: mensagem.para.length, recusados: 0 };
    },
  };
}

/** Só os avisos de contrato deste órgão (a rodada passa por todos os órgãos do banco de teste). */
const doContrato = (mensagens: MensagemDeAviso[]) =>
  mensagens.filter((m) => m.nomeDoRemetente === 'Equipe WWS' && m.para.includes('gestor@prazo.test'));

const contrato = () => obterPrismaPlataforma().contrato.findFirstOrThrow({ where: { orgaoId: ORGAO } });

beforeAll(async () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
  const p = obterPrismaPlataforma();
  await implantarOrgao(p, { id: ORGAO, nome: 'Câmara Municipal do Prazo', slug: ORGAO, cnpj: '00.000.000/0000-77', uf: 'MT', municipio: 'Prazo' });
  await p.contrato.updateMany({ where: { orgaoId: ORGAO }, data: { status: 'ATIVO', gestorEmail: 'gestor@prazo.test' } });
  await p.user.create({ data: { id: 'prazo-admin', name: 'Paula Admin', email: 'paula@prazo.test' } });
  await p.member.create({ data: { id: 'prazo-membro', organizationId: ORGAO, userId: 'prazo-admin', role: 'owner', createdAt: new Date() } });
});

afterAll(async () => {
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('prazo da suspensão', () => {
  it('suspende e o aviso do dia 0 sai por e-mail, assinado pela equipe WWS, com o texto gravado', async () => {
    const suspensao = await mudarStatusDoContrato(ORGAO, AUTOR, 'SUSPENSO', INICIO);
    expect(suspensao.ok).toBe(true);
    expect(await contrato()).toMatchObject({ status: 'SUSPENSO' });

    const transporte = transporteDeTeste();
    await processarAvisos({ agora: INICIO, transporte });
    const [email] = doContrato(transporte.enviadas);
    expect(email?.para.sort()).toEqual(['gestor@prazo.test', 'paula@prazo.test']);
    expect(email?.assunto).toBe('Contrato suspenso: Câmara Municipal do Prazo');
    const gravado = await obterPrismaPlataforma().avisoContrato.findFirstOrThrow({ where: { orgaoId: ORGAO, tipo: 'SUSPENSAO' } });
    expect(email?.texto).toBe(gravado.texto);
  });

  it('lembrete no dia 10, uma vez só', async () => {
    expect(await processarContratos(depois(9))).toMatchObject({ lembretes: 0 });
    const noDia10 = await processarContratos(depois(10));
    expect(noDia10.lembretes).toBeGreaterThanOrEqual(1);
    expect(await processarContratos(depois(10.5))).toMatchObject({ lembretes: 0 });
    expect(await obterPrismaPlataforma().avisoContrato.count({ where: { orgaoId: ORGAO, tipo: 'LEMBRETE', dia: 10 } })).toBe(1);
  });

  it('no fim do prazo bloqueia sozinho, com o aviso e o registro no histórico', async () => {
    const resumo = await processarContratos(depois(30));
    expect(resumo.bloqueios).toBeGreaterThanOrEqual(1);
    expect(await contrato()).toMatchObject({ status: 'BLOQUEADO' });
    const historico = await obterPrismaPlataforma().auditoria.findFirstOrThrow({ where: { orgaoId: ORGAO, acao: 'contrato.bloqueado' } });
    expect(historico.usuarioNome).toBe('Sistema (prazo do contrato)');
  });

  it('prorrogar devolve o acesso até a nova data, e o bloqueio volta nela', async () => {
    const novaData = new Date(depois(45).getTime()).toISOString().slice(0, 10);
    const prorrogado = await prorrogarBloqueioDoContrato(ORGAO, AUTOR, novaData, depois(31));
    expect(prorrogado.ok).toBe(true);
    expect(await contrato()).toMatchObject({ status: 'SUSPENSO' });
    const aviso = await obterPrismaPlataforma().avisoContrato.findFirstOrThrow({ where: { orgaoId: ORGAO, tipo: 'PRORROGACAO' } });
    expect(aviso.texto).toContain('voltaram a funcionar');

    expect(await processarContratos(depois(47))).toMatchObject({ bloqueios: 1 });
    expect(await contrato()).toMatchObject({ status: 'BLOQUEADO' });
  });

  it('reativar devolve tudo e avisa; o bloqueio não se escolhe à mão', async () => {
    const reativado = await mudarStatusDoContrato(ORGAO, AUTOR, 'ATIVO', depois(48));
    expect(reativado).toEqual({ ok: true, mensagem: 'Contrato reativado. O aviso foi para a fila de e-mail.' });
    expect(await contrato()).toMatchObject({ status: 'ATIVO', suspensoEm: null, bloqueioEm: null });
    expect(await obterPrismaPlataforma().avisoContrato.count({ where: { orgaoId: ORGAO, tipo: 'REATIVACAO' } })).toBe(1);

    expect(await mudarStatusDoContrato(ORGAO, AUTOR, 'BLOQUEADO', depois(49))).toEqual({
      ok: false,
      erro: 'O bloqueio acontece sozinho no fim do prazo da suspensão.',
    });
  });
});
