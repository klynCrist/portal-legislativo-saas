import { describe, expect, it } from 'vitest';
import {
  chaveDoDia,
  diasDoEvento,
  enderecoNaAgenda,
  gradeDoMes,
  horaCurta,
  inicioDoDia,
  intervaloDoMes,
  lerMes,
  mesAnterior,
  mesAtual,
  nomeDoMes,
  proximoMes,
  quandoAcontece,
} from './agenda';

const CUIABA = 'America/Cuiaba';
const SAO_PAULO = 'America/Sao_Paulo';

describe('agenda', () => {
  it('o dia do evento é o do fuso do órgão, não o do UTC', () => {
    const sessaoAs21hEmCuiaba = new Date('2026-11-25T01:00:00Z');
    expect(chaveDoDia(sessaoAs21hEmCuiaba, CUIABA)).toBe('2026-11-24');
    expect(chaveDoDia(sessaoAs21hEmCuiaba, 'UTC')).toBe('2026-11-25');
  });

  it('calcula a meia-noite local e o intervalo do mês', () => {
    expect(inicioDoDia('2026-11-01', CUIABA).toISOString()).toBe('2026-11-01T04:00:00.000Z');
    expect(inicioDoDia('2026-11-01', SAO_PAULO).toISOString()).toBe('2026-11-01T03:00:00.000Z');
    const { de, ate } = intervaloDoMes({ ano: 2026, mes: 12 }, CUIABA);
    expect([de.toISOString(), ate.toISOString()]).toEqual(['2026-12-01T04:00:00.000Z', '2027-01-01T04:00:00.000Z']);
  });

  it('lê o mês da URL e usa o mês atual quando o valor não serve', () => {
    expect(lerMes('2026-02', CUIABA)).toEqual({ ano: 2026, mes: 2 });
    for (const invalido of ['2026-13', '1999-01', 'abc', undefined]) {
      expect(lerMes(invalido, CUIABA)).toEqual(mesAtual(CUIABA));
    }
  });

  it('navega entre os meses virando o ano', () => {
    expect(mesAnterior({ ano: 2026, mes: 1 })).toEqual({ ano: 2025, mes: 12 });
    expect(proximoMes({ ano: 2026, mes: 12 })).toEqual({ ano: 2027, mes: 1 });
    expect(nomeDoMes({ ano: 2026, mes: 3 })).toBe('março de 2026');
  });

  it('evento de vários dias ocupa todos eles, com limite contra cadastro errado', () => {
    expect(diasDoEvento(new Date('2026-11-30T12:00:00Z'), new Date('2026-12-02T21:00:00Z'), CUIABA)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
    expect(diasDoEvento(new Date('2026-11-30T12:00:00Z'), null, CUIABA)).toEqual(['2026-11-30']);
    expect(diasDoEvento(new Date('2026-01-01T12:00:00Z'), new Date('2099-01-01T12:00:00Z'), CUIABA)).toHaveLength(92);
  });

  it('a grade começa no domingo e completa as semanas com os meses vizinhos', () => {
    const novembro = gradeDoMes({ ano: 2026, mes: 11 });
    expect(novembro).toHaveLength(5);
    expect(novembro[0]?.[0]).toEqual({ chave: '2026-11-01', dia: 1, doMes: true });
    expect(novembro.at(-1)?.at(-1)).toEqual({ chave: '2026-12-05', dia: 5, doMes: false });

    const agosto = gradeDoMes({ ano: 2026, mes: 8 });
    expect(agosto).toHaveLength(6);
    expect(agosto[0]?.[0]).toEqual({ chave: '2026-07-26', dia: 26, doMes: false });
  });

  it('escreve os horários como 9h e 9h30', () => {
    expect(horaCurta(new Date('2026-11-24T13:00:00Z'), CUIABA)).toBe('9h');
    expect(horaCurta(new Date('2026-11-24T13:30:00Z'), CUIABA)).toBe('9h30');
    expect(horaCurta(new Date('2026-11-24T04:00:00Z'), CUIABA)).toBe('0h');
  });

  it('diz quando o evento acontece, numa frase', () => {
    expect(quandoAcontece(new Date('2026-11-24T13:00:00Z'), new Date('2026-11-24T16:00:00Z'), CUIABA)).toBe(
      'terça-feira, 24 de novembro de 2026, das 9h às 12h',
    );
    expect(quandoAcontece(new Date('2026-11-24T23:00:00Z'), null, CUIABA)).toBe('terça-feira, 24 de novembro de 2026, às 19h');
    expect(quandoAcontece(new Date('2026-11-24T05:00:00Z'), new Date('2026-11-24T05:30:00Z'), CUIABA)).toBe(
      'terça-feira, 24 de novembro de 2026, da 1h à 1h30',
    );
    expect(quandoAcontece(new Date('2026-11-30T12:00:00Z'), new Date('2026-12-04T22:00:00Z'), CUIABA)).toBe(
      'de 30 de novembro a 4 de dezembro de 2026',
    );
  });

  it('aponta para o dia certo na agenda', () => {
    expect(enderecoNaAgenda(new Date('2026-12-01T02:00:00Z'), CUIABA)).toBe('/agenda?mes=2026-11&dia=2026-11-30');
  });
});

describe('primeiro dia do mês', () => {
  it('a agenda escreve 1º de dezembro', () => {
    expect(quandoAcontece(new Date('2026-12-01T13:00:00Z'), null, 'America/Cuiaba')).toBe('terça-feira, 1º de dezembro de 2026, às 9h');
  });
});
