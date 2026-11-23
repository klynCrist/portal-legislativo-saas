import { describe, expect, it } from 'vitest';
import { lerFormularioDeManifestacao } from './ouvidoria';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  const padrao = {
    tipo: 'RECLAMACAO',
    nome: 'Maria Cidadã',
    email: 'Maria@Cidada.test',
    assunto: 'Atendimento   no protocolo',
    mensagem: 'Fui atendida com atraso de duas horas.\r\n\r\nNinguém explicou o motivo.',
    ciente: 'on',
  };
  for (const [campo, valor] of Object.entries({ ...padrao, ...campos })) dados.set(campo, valor);
  return dados;
}

describe('formulário da Ouvidoria', () => {
  it('identificada: e-mail em minúsculas, assunto sem espaços repetidos e parágrafos com LF', () => {
    const leitura = lerFormularioDeManifestacao(formulario({ telefone: ' (65) 99999-0000 ' }));
    expect(leitura.ok && leitura.dados).toEqual({
      tipo: 'RECLAMACAO',
      anonima: false,
      nome: 'Maria Cidadã',
      email: 'maria@cidada.test',
      telefone: '(65) 99999-0000',
      assunto: 'Atendimento no protocolo',
      mensagem: 'Fui atendida com atraso de duas horas.\n\nNinguém explicou o motivo.',
    });
  });

  it('anônima: não pede nem guarda a identificação', () => {
    const leitura = lerFormularioDeManifestacao(formulario({ anonima: 'on', tipo: 'DENUNCIA', nome: '', email: 'invalido' }));
    expect(leitura.ok && leitura.dados).toMatchObject({ anonima: true, nome: null, email: null, telefone: null, tipo: 'DENUNCIA' });
  });

  it('identificada sem nome ou com e-mail inválido: explica a saída (não se identificar)', () => {
    const leitura = lerFormularioDeManifestacao(formulario({ nome: 'Ma', email: '' }));
    expect(!leitura.ok && leitura.erros).toEqual({
      nome: 'Escreva o seu nome, ou marque a opção de não se identificar.',
      email: 'Escreva o seu e-mail, ou marque a opção de não se identificar.',
    });
    expect(lerFormularioDeManifestacao(formulario({ email: 'maria@' }))).toMatchObject({ ok: false, erros: { email: 'E-mail inválido.' } });
  });

  it('exige tipo da lei, assunto, mensagem com detalhe e o aviso de privacidade', () => {
    const leitura = lerFormularioDeManifestacao(formulario({ tipo: 'INFORMACAO', assunto: 'Oi', mensagem: 'Curta', ciente: '' }));
    expect(!leitura.ok && Object.keys(leitura.erros).sort()).toEqual(['assunto', 'ciente', 'mensagem', 'tipo']);
    // O que a pessoa digitou volta para o formulário.
    expect(!leitura.ok && leitura.valores.assunto).toBe('Oi');
  });
});
