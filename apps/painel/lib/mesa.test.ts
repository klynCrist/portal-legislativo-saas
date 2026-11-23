import { describe, expect, it } from 'vitest';
import { lerFormularioDoCargo } from './mesa';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  for (const [campo, valor] of Object.entries({ cargo: 'Presidente', ordem: '1', ...campos })) dados.set(campo, valor);
  return dados;
}

describe('formulário de cargo na Mesa', () => {
  it('ao incluir, exige o vereador', () => {
    expect(lerFormularioDoCargo(formulario({}), true)).toMatchObject({ ok: false, erros: { vereadorId: 'Escolha o vereador.' } });
    expect(lerFormularioDoCargo(formulario({ vereadorId: 'v1', mandato: ' Biênio 2025–2026 ' }), true)).toEqual({
      ok: true,
      vereadorId: 'v1',
      dados: { cargo: 'Presidente', mandato: 'Biênio 2025–2026', ordem: 1 },
    });
  });

  it('ao alterar, não precisa do vereador; mandato vazio vira nulo', () => {
    expect(lerFormularioDoCargo(formulario({ cargo: '1º Secretário', ordem: '3' }), false)).toEqual({
      ok: true,
      vereadorId: '',
      dados: { cargo: '1º Secretário', mandato: null, ordem: 3 },
    });
  });

  it('recusa cargo vazio e posição fora de 0 a 99 (o conteúdo migrado começa do 0)', () => {
    expect(lerFormularioDoCargo(formulario({ ordem: '0' }), false)).toMatchObject({ ok: true, dados: { ordem: 0 } });
    for (const ordem of ['100', '', 'a', '-1']) {
      expect(lerFormularioDoCargo(formulario({ ordem }), false)).toMatchObject({ ok: false, erros: { ordem: 'Use um número de 0 a 99.' } });
    }
    expect(lerFormularioDoCargo(formulario({ cargo: ' ' }), false)).toMatchObject({ ok: false, erros: { cargo: expect.any(String) } });
  });
});
