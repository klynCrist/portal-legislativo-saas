import { describe, expect, it } from 'vitest';
import { lerFormularioDeEvento, periodoDoParametro } from './agenda';

const CUIABA = 'America/Cuiaba';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  const padrao = { titulo: '45ª Sessão Ordinária', inicio: '2026-11-24T09:00', publicado: 'rascunho' };
  for (const [campo, valor] of Object.entries({ ...padrao, ...campos })) dados.set(campo, valor);
  return dados;
}

describe('formulário de evento', () => {
  it('lê a hora local do órgão e deixa vazios como nulos', () => {
    expect(lerFormularioDeEvento(formulario({ tipo: ' ', local: 'Plenário' }), CUIABA)).toEqual({
      ok: true,
      dados: {
        titulo: '45ª Sessão Ordinária',
        tipo: null,
        descricao: null,
        // 9h em Cuiabá (UTC-4) = 13h UTC.
        inicio: new Date('2026-11-24T13:00:00Z'),
        fim: null,
        local: 'Plenário',
        linkTransmissao: null,
        publicado: false,
      },
    });
  });

  it('término antes do início é recusado', () => {
    const leitura = lerFormularioDeEvento(formulario({ fim: '2026-11-24T08:00' }), CUIABA);
    expect(!leitura.ok && leitura.erros).toEqual({ fim: 'O término precisa ser depois do início.' });
    const certo = lerFormularioDeEvento(formulario({ fim: '2026-11-26T18:00', publicado: 'publicado' }), CUIABA);
    expect(certo.ok && [certo.dados.fim?.toISOString(), certo.dados.publicado]).toEqual(['2026-11-26T22:00:00.000Z', true]);
  });

  it('exige título, início e situação, e transmissão só com https', () => {
    const leitura = lerFormularioDeEvento(
      formulario({ titulo: 'a', inicio: '', publicado: 'talvez', linkTransmissao: 'http://youtube.test/ao-vivo' }),
      CUIABA,
    );
    expect(!leitura.ok && Object.keys(leitura.erros).sort()).toEqual(['inicio', 'linkTransmissao', 'publicado', 'titulo']);
    expect(!leitura.ok && leitura.valores.titulo).toBe('a');

    const https = lerFormularioDeEvento(formulario({ linkTransmissao: 'https://youtube.test/ao-vivo' }), CUIABA);
    expect(https.ok && https.dados.linkTransmissao).toBe('https://youtube.test/ao-vivo');
  });

  it('período da lista: próximos por padrão', () => {
    expect(periodoDoParametro(undefined)).toBe('proximos');
    expect(periodoDoParametro('passados')).toBe('passados');
    expect(periodoDoParametro('ontem')).toBe('proximos');
  });
});
