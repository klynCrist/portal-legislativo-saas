import { describe, expect, it } from 'vitest';
import { lerFormularioDoOrgao } from './dados-do-orgao';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  for (const [campo, valor] of Object.entries(campos)) dados.set(campo, valor);
  return dados;
}

describe('formulário dos dados do órgão', () => {
  it('tudo em branco apaga os dados (nenhum campo é obrigatório)', () => {
    expect(lerFormularioDoOrgao(formulario({}))).toEqual({
      ok: true,
      dados: {
        email: null,
        telefone: null,
        endereco: null,
        horarioAtendimento: null,
        sessoesOrdinarias: null,
        textoSobre: null,
        redes: null,
        encarregadoNome: null,
        encarregadoEmail: null,
      },
    });
  });

  it('guarda só as redes preenchidas', () => {
    const leitura = lerFormularioDoOrgao(
      formulario({
        telefone: '(65) 3000-0001',
        instagram: ' https://www.instagram.com/camara ',
        youtube: 'https://youtu.be/abc',
        encarregadoEmail: 'lgpd@camara.test',
      }),
    );
    expect(leitura.ok && leitura.dados).toMatchObject({
      telefone: '(65) 3000-0001',
      redes: { instagram: 'https://www.instagram.com/camara', youtube: 'https://youtu.be/abc' },
      encarregadoEmail: 'lgpd@camara.test',
    });
  });

  it('cada rede só aceita endereço https do próprio site', () => {
    const leitura = lerFormularioDoOrgao(
      formulario({
        facebook: 'https://www.instagram.com/camara',
        instagram: 'http://www.instagram.com/camara',
        x: 'https://twitter.com.invasor.test/camara',
        youtube: 'https://m.youtube.com/@camara',
      }),
    );
    expect(!leitura.ok && Object.keys(leitura.erros).sort()).toEqual(['facebook', 'instagram', 'x']);
  });

  it('recusa e-mails e telefone inválidos', () => {
    const leitura = lerFormularioDoOrgao(formulario({ email: 'contato@', telefone: '3000-0001', encarregadoEmail: 'lgpd' }));
    expect(!leitura.ok && Object.keys(leitura.erros).sort()).toEqual(['email', 'encarregadoEmail', 'telefone']);
  });
});
