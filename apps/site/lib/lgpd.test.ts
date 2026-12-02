import { describe, expect, it } from 'vitest';
import { lerFormularioDeSolicitacao } from './lgpd';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  const padrao = {
    direito: 'CORRECAO',
    nome: 'Rita Titular',
    email: 'Rita@Titular.test',
    descricao: 'Meu e-mail no cadastro de visitantes está errado.\r\n\r\nO certo é o deste formulário.',
    ciente: 'on',
  };
  for (const [campo, valor] of Object.entries({ ...padrao, ...campos })) dados.set(campo, valor);
  return dados;
}

describe('formulário da solicitação do titular', () => {
  it('direito, identificação com e-mail em minúsculas e a descrição em LF', () => {
    const leitura = lerFormularioDeSolicitacao(formulario({ telefone: ' (65) 97777-0000 ' }));
    expect(leitura.ok && leitura.dados).toEqual({
      direito: 'CORRECAO',
      nome: 'Rita Titular',
      email: 'rita@titular.test',
      telefone: '(65) 97777-0000',
      descricao: 'Meu e-mail no cadastro de visitantes está errado.\n\nO certo é o deste formulário.',
    });
  });

  it('exige um direito do art. 18, nome, e-mail válido, descrição e o aviso de privacidade', () => {
    const leitura = lerFormularioDeSolicitacao(formulario({ direito: 'APAGAR_TUDO', nome: 'Ri', email: 'rita@', descricao: 'Curta', ciente: '' }));
    expect(!leitura.ok && Object.keys(leitura.erros).sort()).toEqual(['ciente', 'descricao', 'direito', 'email', 'nome']);
    expect(!leitura.ok && leitura.valores.descricao).toBe('Curta');
    expect(lerFormularioDeSolicitacao(formulario({ telefone: '' }))).toMatchObject({ ok: true, dados: { telefone: null } });
  });
});
