import { describe, expect, it } from 'vitest';
import { lerFormularioDePedido, lerRazoesDoRecurso } from './esic';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  const padrao = {
    nome: 'João Requerente',
    email: 'Joao@Requerente.test',
    pedido: 'Lista de contratos de limpeza de 2025.\r\n\r\nCom valores e empresas.',
    ciente: 'on',
  };
  for (const [campo, valor] of Object.entries({ ...padrao, ...campos })) dados.set(campo, valor);
  return dados;
}

describe('formulário do e-SIC', () => {
  it('identificação, e-mail em minúsculas e o pedido com parágrafos em LF', () => {
    const leitura = lerFormularioDePedido(formulario({ telefone: ' (65) 98888-0000 ' }));
    expect(leitura.ok && leitura.dados).toEqual({
      nome: 'João Requerente',
      email: 'joao@requerente.test',
      telefone: '(65) 98888-0000',
      pedido: 'Lista de contratos de limpeza de 2025.\n\nCom valores e empresas.',
    });
  });

  it('exige nome, e-mail válido, pedido com detalhe e o aviso de privacidade (nunca o motivo)', () => {
    const leitura = lerFormularioDePedido(formulario({ nome: 'Jo', email: 'joao@', pedido: 'Curto', ciente: '' }));
    expect(!leitura.ok && Object.keys(leitura.erros).sort()).toEqual(['ciente', 'email', 'nome', 'pedido']);
    expect(!leitura.ok && leitura.valores.pedido).toBe('Curto');
    expect(lerFormularioDePedido(formulario({ telefone: '' }))).toMatchObject({ ok: true, dados: { telefone: null } });
  });
});

describe('razões do recurso', () => {
  it('aceita texto no tamanho e recusa o curto, devolvendo o que foi escrito', () => {
    const dados = new FormData();
    dados.set('razoes', '  A informação é pública e não tem sigilo.  ');
    expect(lerRazoesDoRecurso(dados)).toEqual({ ok: true, razoes: 'A informação é pública e não tem sigilo.' });
    dados.set('razoes', 'Não');
    expect(lerRazoesDoRecurso(dados)).toEqual({ ok: false, erro: 'Explique por que você recorre (pelo menos 10 caracteres).', razoes: 'Não' });
  });
});
