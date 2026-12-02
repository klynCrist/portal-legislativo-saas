import { describe, expect, it } from 'vitest';
import {
  DECISOES_DA_SOLICITACAO,
  direitoDoParametro,
  lerRespostaDaSolicitacao,
  prazoDaSolicitacaoDoParametro,
  situacaoDaSolicitacaoDoParametro,
} from './lgpd';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  for (const [campo, valor] of Object.entries(campos)) dados.set(campo, valor);
  return dados;
}

describe('filtros da caixa da LGPD', () => {
  it('em aberto por padrão; prazo e direito só os que existem', () => {
    expect(situacaoDaSolicitacaoDoParametro(undefined)).toBe('abertas');
    expect(situacaoDaSolicitacaoDoParametro('respondidas')).toBe('respondidas');
    expect(situacaoDaSolicitacaoDoParametro('apagadas')).toBe('abertas');
    expect(prazoDaSolicitacaoDoParametro('vencidas')).toBe('vencidas');
    expect(prazoDaSolicitacaoDoParametro('ontem')).toBeNull();
    expect(direitoDoParametro('PORTABILIDADE')).toBe('PORTABILIDADE');
    expect(direitoDoParametro('qualquer')).toBeNull();
  });
});

describe('resposta à solicitação', () => {
  it('as decisões seguem o art. 18, § 4º, na ordem do formulário', () => {
    expect(DECISOES_DA_SOLICITACAO.map((d) => d.valor)).toEqual([
      'ATENDIDA',
      'PARCIALMENTE_ATENDIDA',
      'NEGADA',
      'SEM_DADOS',
      'NAO_E_CONTROLADORA',
    ]);
  });

  it('lê a decisão e o texto (CRLF vira LF) e recusa decisão de fora ou texto curto', () => {
    expect(lerRespostaDaSolicitacao(formulario({ decisao: 'SEM_DADOS', resposta: 'Não há dados seus.\r\n\r\nConferimos os cadastros.' }))).toMatchObject({
      ok: true,
      decisao: 'SEM_DADOS',
      resposta: 'Não há dados seus.\n\nConferimos os cadastros.',
    });
    expect(lerRespostaDaSolicitacao(formulario({ decisao: 'CONCEDIDO', resposta: 'Ok' }))).toEqual({
      ok: false,
      erros: { decisao: 'Escolha a resposta à solicitação.', resposta: 'Escreva a resposta com pelo menos 10 caracteres.' },
      valores: { decisao: 'CONCEDIDO', resposta: 'Ok' },
    });
  });
});
