import { describe, expect, it } from 'vitest';
import { categoriaDoParametro, lerFormularioDeItem } from './transparencia';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  const padrao = { categoria: 'PESSOAL', titulo: 'Folha de pagamento', publicado: 'rascunho' };
  for (const [campo, valor] of Object.entries({ ...padrao, ...campos })) dados.set(campo, valor);
  return dados;
}

describe('formulário de item de transparência', () => {
  it('link para outro sistema, com ordem padrão zero', () => {
    expect(lerFormularioDeItem(formulario({ url: 'https://folha.test/camara' }), null)).toEqual({
      ok: true,
      dados: {
        categoria: 'PESSOAL',
        titulo: 'Folha de pagamento',
        descricao: null,
        url: 'https://folha.test/camara',
        arquivoId: null,
        referencia: null,
        data: null,
        ordem: 0,
        publicado: false,
      },
    });
  });

  it('PDF enviado dispensa o link (e o link digitado não é gravado)', () => {
    const leitura = lerFormularioDeItem(
      formulario({ url: 'https://ignorado.test', referencia: '2º quadrimestre de 2026', data: '2026-09-30', ordem: '3' }),
      'arquivo-1',
    );
    expect(leitura.ok && leitura.dados).toMatchObject({
      url: null,
      arquivoId: 'arquivo-1',
      referencia: '2º quadrimestre de 2026',
      data: new Date('2026-09-30T00:00:00Z'),
      ordem: 3,
    });
  });

  it('exige link ou PDF e recusa seção, ordem e data inválidas', () => {
    expect(lerFormularioDeItem(formulario({}), null)).toMatchObject({ ok: false, erros: { url: expect.any(String) } });
    const leitura = lerFormularioDeItem(formulario({ categoria: 'OUTRA', ordem: '-1', url: 'ftp://x.test' }), null);
    expect(!leitura.ok && Object.keys(leitura.erros).sort()).toEqual(['categoria', 'ordem', 'url']);
    expect(lerFormularioDeItem(formulario({ url: 'https://a.test', data: '31/12/2026' }), null)).toMatchObject({
      ok: false,
      erros: { data: 'Data inválida.' },
    });
  });

  it('seção da URL só se existir', () => {
    expect(categoriaDoParametro('PESSOAL')).toBe('PESSOAL');
    expect(categoriaDoParametro('pessoal')).toBeNull();
    expect(categoriaDoParametro(undefined)).toBeNull();
  });
});
