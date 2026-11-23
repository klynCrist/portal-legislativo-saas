import { describe, expect, it } from 'vitest';
import {
  DECISOES_DO_PEDIDO,
  DECISOES_DO_RECURSO,
  lerDecisaoDoRecurso,
  lerRespostaDoPedido,
  prazoDoPedidoDoParametro,
  situacaoDoPedidoDoParametro,
} from './esic';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  for (const [campo, valor] of Object.entries(campos)) dados.set(campo, valor);
  return dados;
}

describe('filtros da caixa do e-SIC', () => {
  it('em aberto por padrão; prazo só os que existem', () => {
    expect(situacaoDoPedidoDoParametro(undefined)).toBe('abertos');
    expect(situacaoDoPedidoDoParametro('em-recurso')).toBe('em-recurso');
    expect(situacaoDoPedidoDoParametro('apagados')).toBe('abertos');
    expect(prazoDoPedidoDoParametro('vencidos')).toBe('vencidos');
    expect(prazoDoPedidoDoParametro('amanha')).toBeNull();
  });
});

describe('resposta e decisão do recurso', () => {
  it('as opções seguem a lei, na ordem do formulário', () => {
    expect(DECISOES_DO_PEDIDO.map((d) => d.valor)).toEqual([
      'CONCEDIDO',
      'PARCIALMENTE_CONCEDIDO',
      'NEGADO',
      'INEXISTENTE',
      'SEM_COMPETENCIA',
      'NAO_E_PEDIDO',
      'REPETIDO',
    ]);
    expect(DECISOES_DO_RECURSO.map((d) => d.valor)).toEqual(['PROVIDO', 'PARCIALMENTE_PROVIDO', 'NAO_PROVIDO']);
  });

  it('lê a decisão e o texto (CRLF vira LF) e recusa decisão de fora ou texto curto', () => {
    expect(lerRespostaDoPedido(formulario({ decisao: 'NEGADO', resposta: 'Informação sigilosa.\r\n\r\nArt. 23 da LAI.' }))).toMatchObject({
      ok: true,
      decisao: 'NEGADO',
      resposta: 'Informação sigilosa.\n\nArt. 23 da LAI.',
    });
    expect(lerRespostaDoPedido(formulario({ decisao: 'PROVIDO', resposta: 'Ok' }))).toEqual({
      ok: false,
      erros: { decisao: 'Escolha a resposta ao pedido.', resposta: 'Escreva a resposta com pelo menos 10 caracteres.' },
      valores: { decisao: 'PROVIDO', resposta: 'Ok' },
    });
    expect(lerDecisaoDoRecurso(formulario({ decisao: 'CONCEDIDO', resposta: 'Texto longo o bastante.' }))).toMatchObject({
      ok: false,
      erros: { decisao: 'Escolha a decisão do recurso.' },
    });
  });
});
