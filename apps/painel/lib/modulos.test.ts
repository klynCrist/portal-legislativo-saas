import { describe, expect, it } from 'vitest';
import { descreverModulo, lerModulos } from './modulos';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  for (const [campo, valor] of Object.entries(campos)) dados.set(campo, valor);
  return dados;
}

describe('módulos por contrato', () => {
  it('externo exige link https completo; no portal, o link é descartado', () => {
    expect(
      lerModulos(formulario({ ouvidoria: 'EXTERNO', ouvidoriaLink: ' https://falabr.cgu.gov.br ', esic: 'NATIVO', esicLink: 'https://antigo.test' })),
    ).toEqual({
      ok: true,
      modulos: { ouvidoria: { modo: 'EXTERNO', link: 'https://falabr.cgu.gov.br/' }, esic: { modo: 'NATIVO', link: null } },
    });
  });

  it('recusa modo desconhecido e link sem https, devolvendo o que foi digitado', () => {
    const leitura = lerModulos(formulario({ ouvidoria: 'OUTRO', ouvidoriaLink: '', esic: 'EXTERNO', esicLink: 'http://sic.test' }));
    expect(leitura).toEqual({
      ok: false,
      erros: {
        ouvidoria: 'Escolha onde a Ouvidoria funciona.',
        esicLink: 'Informe o endereço completo do outro sistema, começando por https://.',
      },
      valores: { ouvidoria: 'OUTRO', ouvidoriaLink: '', esic: 'EXTERNO', esicLink: 'http://sic.test' },
    });
  });

  it('descreve para o histórico', () => {
    expect(descreverModulo('esic', { modo: 'EXTERNO', link: 'https://falabr.cgu.gov.br/publico' })).toBe('e-SIC em outro sistema (falabr.cgu.gov.br)');
    expect(descreverModulo('ouvidoria', { modo: 'NATIVO', link: null })).toBe('Ouvidoria no portal');
  });
});
