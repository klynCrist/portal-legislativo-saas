import { describe, expect, it } from 'vitest';
import { lerTextoDoAtendimento, prazoNaCaixaDoParametro, situacaoDoPrazo, situacaoNaCaixaDoParametro, tipoDoParametro } from './ouvidoria';

const dia = (texto: string) => new Date(`${texto}T00:00:00Z`);

describe('prazo na caixa da Ouvidoria', () => {
  const hoje = dia('2026-11-21');

  it('vencida, vence hoje, amanhã, em breve ou com folga', () => {
    expect(situacaoDoPrazo(dia('2026-11-18'), hoje)).toEqual({ texto: 'Vencida há 3 dias', tom: 'vermelho' });
    expect(situacaoDoPrazo(dia('2026-11-20'), hoje)).toEqual({ texto: 'Vencida há 1 dia', tom: 'vermelho' });
    expect(situacaoDoPrazo(hoje, hoje)).toEqual({ texto: 'Vence hoje', tom: 'ambar' });
    expect(situacaoDoPrazo(dia('2026-11-22'), hoje)).toEqual({ texto: 'Vence amanhã', tom: 'ambar' });
    expect(situacaoDoPrazo(dia('2026-11-26'), hoje)).toEqual({ texto: 'Faltam 5 dias', tom: 'ambar' });
    expect(situacaoDoPrazo(dia('2026-12-21'), hoje)).toEqual({ texto: 'Faltam 30 dias', tom: 'cinza' });
  });
});

describe('filtros da caixa', () => {
  it('em aberto por padrão; prazo e tipo só os que existem', () => {
    expect(situacaoNaCaixaDoParametro(undefined)).toBe('abertas');
    expect(situacaoNaCaixaDoParametro('arquivadas')).toBe('arquivadas');
    expect(situacaoNaCaixaDoParametro('apagadas')).toBe('abertas');
    expect(prazoNaCaixaDoParametro('vencidas')).toBe('vencidas');
    expect(prazoNaCaixaDoParametro('amanha')).toBeNull();
    expect(tipoDoParametro('DENUNCIA')).toBe('DENUNCIA');
    expect(tipoDoParametro('denuncia')).toBeNull();
  });
});

describe('texto do atendimento', () => {
  it('aceita texto no tamanho e recusa o curto, devolvendo o que foi digitado', () => {
    const dados = new FormData();
    dados.set('resposta', '  A poda foi agendada.\r\n\r\nObrigado.  ');
    expect(lerTextoDoAtendimento(dados, 'resposta', 10, 100, 'a resposta')).toEqual({
      ok: true,
      texto: 'A poda foi agendada.\n\nObrigado.',
    });
    dados.set('resposta', 'Ok');
    expect(lerTextoDoAtendimento(dados, 'resposta', 10, 100, 'a resposta')).toEqual({
      ok: false,
      erros: { resposta: 'Escreva a resposta com pelo menos 10 caracteres.' },
      valores: { resposta: 'Ok' },
    });
  });
});
