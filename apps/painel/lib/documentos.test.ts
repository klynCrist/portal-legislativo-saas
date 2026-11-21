import { describe, expect, it } from 'vitest';
import { lerFormularioDeDocumento } from './documentos';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  const padrao = {
    tipoId: 'tipo-1',
    numero: '12',
    ano: '2026',
    ementa: 'Dispõe sobre o horário das unidades de saúde.',
    data: '2026-11-10',
    publicado: 'publicado',
  };
  for (const [campo, valor] of Object.entries({ ...padrao, ...campos })) dados.set(campo, valor);
  return dados;
}

describe('formulário de documento', () => {
  it('lê número, ano e a data civil à meia-noite UTC', () => {
    expect(lerFormularioDeDocumento(formulario({ autoria: ' Poder Executivo ' }), null, 2026)).toEqual({
      ok: true,
      dados: {
        tipoId: 'tipo-1',
        numero: 12,
        ano: 2026,
        ementa: 'Dispõe sobre o horário das unidades de saúde.',
        data: new Date('2026-11-10T00:00:00Z'),
        autoria: 'Poder Executivo',
        situacao: null,
        arquivoId: null,
        arquivoUrl: null,
        publicado: true,
      },
    });
  });

  it('com PDF enviado, o link externo não é gravado', () => {
    const leitura = lerFormularioDeDocumento(formulario({ arquivoUrl: 'https://leis.test/12' }), 'arquivo-1', 2026);
    expect(leitura.ok && [leitura.dados.arquivoId, leitura.dados.arquivoUrl]).toEqual(['arquivo-1', null]);
    const semPdf = lerFormularioDeDocumento(formulario({ arquivoUrl: 'https://leis.test/12' }), null, 2026);
    expect(semPdf.ok && semPdf.dados.arquivoUrl).toBe('https://leis.test/12');
  });

  it('recusa número, ano, data e endereço inválidos', () => {
    const leitura = lerFormularioDeDocumento(
      formulario({ tipoId: '', numero: '12a', ano: '26', data: '', arquivoUrl: 'leis.test/12' }),
      null,
      2026,
    );
    expect(!leitura.ok && Object.keys(leitura.erros).sort()).toEqual(['ano', 'arquivoUrl', 'data', 'numero', 'tipoId']);

    expect(lerFormularioDeDocumento(formulario({ numero: '0' }), null, 2026)).toMatchObject({ ok: false, erros: { numero: expect.any(String) } });
    expect(lerFormularioDeDocumento(formulario({ ano: '2028' }), null, 2026)).toMatchObject({ ok: false, erros: { ano: expect.any(String) } });
    expect(lerFormularioDeDocumento(formulario({ data: '2026-02-30' }), null, 2026)).toMatchObject({
      ok: false,
      erros: { data: 'Data inválida.' },
    });
  });
});
