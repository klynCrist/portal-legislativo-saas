import { describe, expect, it } from 'vitest';
import { valoresDoFormulario } from './formulario';

describe('valoresDoFormulario', () => {
  it('troca o CRLF das áreas de texto por LF e deixa vazio o que não veio', () => {
    const dados = new FormData();
    dados.set('texto', 'Primeiro parágrafo.\r\n\r\nSegundo.\rTerceiro.');
    expect(valoresDoFormulario(dados, ['texto', 'ausente'])).toEqual({
      texto: 'Primeiro parágrafo.\n\nSegundo.\nTerceiro.',
      ausente: '',
    });
  });
});
