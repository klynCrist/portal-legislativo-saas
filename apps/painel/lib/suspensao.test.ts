import { describe, expect, it } from 'vitest';
import { avisoDevido, chaveDoAviso, diasAte, diasDesde, prorrogacao, textoDoAviso, transicaoDoStatus } from './suspensao';

const CUIABA = 'America/Cuiaba';
const DIA = 86_400_000;
const AGORA = new Date('2026-12-09T15:00:00Z'); // 11h em Cuiabá
const depois = (dias: number, de = AGORA) => new Date(de.getTime() + dias * DIA);
const ativo = { status: 'ATIVO' as const, suspensoEm: null, bloqueioEm: null };
const suspenso = { status: 'SUSPENSO' as const, suspensoEm: AGORA, bloqueioEm: depois(30) };

describe('transição da situação do contrato', () => {
  it('suspender dá 30 dias até o bloqueio e manda o aviso do dia 0', () => {
    const t = transicaoDoStatus(ativo, 'SUSPENSO', AGORA, CUIABA);
    expect(t).toEqual({
      ok: true,
      dados: { status: 'SUSPENSO', suspensoEm: AGORA, bloqueioEm: depois(30) },
      aviso: { tipo: 'SUSPENSAO', dia: 0, bloqueioEm: depois(30) },
      auditoria: { acao: 'contrato.suspenso', resumo: 'Equipe WWS suspendeu o contrato (bloqueio em 08/01/2027)' },
    });
  });

  it('reativar limpa a suspensão e avisa; ativar da implantação não avisa', () => {
    const reativado = transicaoDoStatus({ ...suspenso, status: 'BLOQUEADO' }, 'ATIVO', depois(31), CUIABA);
    expect(reativado.ok && reativado.dados).toEqual({ status: 'ATIVO', suspensoEm: null, bloqueioEm: null });
    expect(reativado.ok && reativado.aviso).toEqual({ tipo: 'REATIVACAO', dia: 31, bloqueioEm: null });
    const ativado = transicaoDoStatus({ status: 'IMPLANTACAO', suspensoEm: null, bloqueioEm: null }, 'ATIVO', AGORA, CUIABA);
    expect(ativado.ok && ativado.aviso).toBeNull();
  });

  it('o bloqueio não se escolhe; bloqueado não volta a suspenso pela situação nem a implantação', () => {
    expect(transicaoDoStatus(suspenso, 'BLOQUEADO', AGORA, CUIABA)).toEqual({
      ok: false,
      erro: 'O bloqueio acontece sozinho no fim do prazo da suspensão.',
    });
    expect(transicaoDoStatus({ ...suspenso, status: 'BLOQUEADO' }, 'SUSPENSO', AGORA, CUIABA).ok).toBe(false);
    expect(transicaoDoStatus(suspenso, 'IMPLANTACAO', AGORA, CUIABA).ok).toBe(false);
    expect(transicaoDoStatus(ativo, 'ATIVO', AGORA, CUIABA)).toEqual({ ok: false, erro: 'O contrato já está nessa situação.' });
  });
});

describe('prorrogação do bloqueio', () => {
  it('dá novo prazo ao suspenso e devolve o acesso ao bloqueado', () => {
    const t = prorrogacao(suspenso, depois(45), depois(12), CUIABA);
    expect(t).toEqual({
      ok: true,
      dados: { status: 'SUSPENSO', bloqueioEm: depois(45) },
      aviso: { tipo: 'PRORROGACAO', dia: 12, bloqueioEm: depois(45) },
      auditoria: { acao: 'contrato.prorrogado', resumo: 'Equipe WWS prorrogou o bloqueio para 23/01/2027' },
    });
    expect(prorrogacao({ ...suspenso, status: 'BLOQUEADO' }, depois(40), depois(31), CUIABA).ok).toBe(true);
  });

  it('recusa data passada, prazo menor e contrato que não está suspenso', () => {
    expect(prorrogacao(suspenso, depois(-1), AGORA, CUIABA)).toEqual({ ok: false, erro: 'Escolha uma data futura.' });
    expect(prorrogacao(suspenso, depois(20), AGORA, CUIABA).ok).toBe(false);
    expect(prorrogacao(ativo, depois(20), AGORA, CUIABA).ok).toBe(false);
  });
});

describe('aviso devido no trabalho do prazo', () => {
  const contrato = { suspensoEm: AGORA, bloqueioEm: depois(30) };

  it('lembretes nos dias 10 e 20, um de cada vez, e o bloqueio no fim do prazo', () => {
    expect(avisoDevido(contrato, [], depois(9))).toBeNull();
    expect(avisoDevido(contrato, [], depois(10))).toEqual({ tipo: 'LEMBRETE', dia: 10, bloqueioEm: depois(30) });
    const comO10 = [{ tipo: 'LEMBRETE' as const, dia: 10, bloqueioEm: depois(30) }];
    expect(avisoDevido(contrato, comO10, depois(15))).toBeNull();
    expect(avisoDevido(contrato, comO10, depois(20))).toEqual({ tipo: 'LEMBRETE', dia: 20, bloqueioEm: depois(30) });
    expect(avisoDevido(contrato, comO10, depois(30))).toEqual({ tipo: 'BLOQUEIO', dia: 30, bloqueioEm: depois(30) });
    expect(avisoDevido(contrato, [{ tipo: 'BLOQUEIO', dia: 30, bloqueioEm: depois(30) }], depois(31))).toBeNull();
  });

  it('painel parado não manda lembrete atrasado, e prorrogação conta como lembrete', () => {
    expect(avisoDevido(contrato, [], depois(23))).toEqual({ tipo: 'LEMBRETE', dia: 20, bloqueioEm: depois(30) });
    expect(avisoDevido(contrato, [{ tipo: 'PRORROGACAO', dia: 21, bloqueioEm: depois(45) }], depois(25))).toBeNull();
  });

  it('prorrogado depois do bloqueio, bloqueia de novo na nova data', () => {
    const prorrogado = { suspensoEm: AGORA, bloqueioEm: depois(45) };
    const gravados = [
      { tipo: 'BLOQUEIO' as const, dia: 30, bloqueioEm: depois(30) },
      { tipo: 'PRORROGACAO' as const, dia: 33, bloqueioEm: depois(45) },
    ];
    expect(avisoDevido(prorrogado, gravados, depois(35))).toBeNull();
    expect(avisoDevido(prorrogado, gravados, depois(40))).toEqual({ tipo: 'LEMBRETE', dia: 40, bloqueioEm: depois(45) });
    expect(avisoDevido(prorrogado, gravados, depois(45))).toEqual({ tipo: 'BLOQUEIO', dia: 45, bloqueioEm: depois(45) });
  });

  it('a chave separa lembretes por dia e bloqueios por prazo', () => {
    expect(chaveDoAviso('c1', AGORA, { tipo: 'LEMBRETE', dia: 10, bloqueioEm: depois(30) })).toBe(`c1:${AGORA.toISOString()}:lembrete:10`);
    expect(chaveDoAviso('c1', AGORA, { tipo: 'BLOQUEIO', dia: 30, bloqueioEm: depois(30) })).toBe(
      `c1:${AGORA.toISOString()}:bloqueio:${depois(30).toISOString()}`,
    );
    expect(chaveDoAviso('c1', AGORA, { tipo: 'SUSPENSAO', dia: 0, bloqueioEm: depois(30) })).toBeNull();
  });

  it('conta os dias desde a suspensão e até o bloqueio', () => {
    expect(diasDesde(AGORA, depois(10.5))).toBe(10);
    expect(diasAte(depois(30), depois(10.5))).toBe(20);
  });
});

describe('texto dos avisos', () => {
  const base = { orgao: 'Câmara Municipal de Teste', suspensoEm: AGORA, bloqueioEm: depois(30), fuso: CUIABA };

  it('suspensão: datas no fuso do órgão, o que continua funcionando e o rodapé', () => {
    const { assunto, texto } = textoDoAviso('SUSPENSAO', { ...base, dia: 0, agora: AGORA });
    expect(assunto).toBe('Contrato suspenso: Câmara Municipal de Teste');
    expect(texto).toContain('foi suspenso em 09/12/2026.');
    expect(texto).toContain('funcionando normalmente até 08/01/2027, às 11:00.');
    expect(texto).toContain('Nenhum dado é apagado');
    expect(texto.endsWith('responsável ou administrador do portal.')).toBe(true);
  });

  it('lembrete conta os dias que faltam; bloqueio fala dos protocolos em aberto', () => {
    expect(textoDoAviso('LEMBRETE', { ...base, dia: 20, agora: depois(20) }).texto).toContain('Faltam 10 dias');
    expect(textoDoAviso('LEMBRETE', { ...base, dia: 29, agora: depois(29.5) }).texto).toContain('Faltam 1 dia:');
    const bloqueio = textoDoAviso('BLOQUEIO', { ...base, dia: 30, agora: depois(30) });
    expect(bloqueio.assunto).toBe('Portal bloqueado: Câmara Municipal de Teste');
    expect(bloqueio.texto).toContain('pedidos do e-SIC em aberto');
  });

  it('prorrogação muda o texto quando o órgão estava bloqueado', () => {
    const normal = textoDoAviso('PRORROGACAO', { ...base, bloqueioEm: depois(45), dia: 12, agora: depois(12) }).texto;
    const desbloqueio = textoDoAviso('PRORROGACAO', { ...base, bloqueioEm: depois(45), dia: 31, agora: depois(31), estavaBloqueado: true }).texto;
    expect(normal).toContain('prorrogado para 23/01/2027, às 11:00.');
    expect(normal).toContain('tudo continua funcionando');
    expect(desbloqueio).toContain('voltaram a funcionar');
  });
});
