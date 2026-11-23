import { describe, expect, it } from 'vitest';
import { lerFormularioDeVereador, situacaoDoVereadorDoParametro } from './vereadores';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  const padrao = { nome: 'Maria Silva', ativo: 'sim' };
  for (const [campo, valor] of Object.entries({ ...padrao, ...campos })) dados.set(campo, valor);
  return dados;
}

describe('formulário de vereador', () => {
  it('cria o endereço a partir do nome e deixa a foto migrada como está', () => {
    expect(lerFormularioDeVereador(formulario({ nome: ' Professora Maria  Ávila ', partido: ' PSD ' }), null)).toEqual({
      ok: true,
      dados: {
        nome: 'Professora Maria  Ávila',
        slug: 'professora-maria-avila',
        partido: 'PSD',
        biografia: null,
        email: null,
        telefone: null,
        gabinete: null,
        fotoArquivoId: null,
        ativo: true,
        ordem: 0,
      },
    });
  });

  it('com foto nova ou removida, apaga a do conteúdo migrado', () => {
    const leitura = lerFormularioDeVereador(formulario({ ativo: 'nao', ordem: '3', slug: 'Maria-Silva' }), 'arquivo-1', true);
    expect(leitura.ok && leitura.dados).toMatchObject({
      slug: 'maria-silva',
      fotoArquivoId: 'arquivo-1',
      fotoUrl: null,
      ativo: false,
      ordem: 3,
    });
  });

  it('recusa e-mail, telefone, endereço e ordem inválidos', () => {
    const leitura = lerFormularioDeVereador(
      formulario({ email: 'maria@', telefone: '3000-0001', slug: 'maria silva', ordem: '-1' }),
      null,
    );
    expect(!leitura.ok && Object.keys(leitura.erros).sort()).toEqual(['email', 'ordem', 'slug', 'telefone']);
    expect(lerFormularioDeVereador(formulario({ nome: ' ' }), null)).toMatchObject({ ok: false, erros: { nome: expect.any(String) } });
    expect(lerFormularioDeVereador(formulario({ ativo: '' }), null)).toMatchObject({ ok: false, erros: { ativo: 'Escolha a situação.' } });
  });

  it('filtro da lista: os em exercício, a não ser que peça outro', () => {
    expect(situacaoDoVereadorDoParametro(undefined)).toBe('em-exercicio');
    expect(situacaoDoVereadorDoParametro('fora-do-mandato')).toBe('fora-do-mandato');
    expect(situacaoDoVereadorDoParametro('todos')).toBe('todos');
    expect(situacaoDoVereadorDoParametro('qualquer')).toBe('em-exercicio');
  });
});
