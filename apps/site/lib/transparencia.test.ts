import { describe, expect, it } from 'vitest';
import { CATEGORIAS_DA_TRANSPARENCIA, enderecoDaSecao, secaoDoEndereco } from './transparencia';

describe('endereços das seções da transparência', () => {
  it('cada seção tem um endereço legível e só dela, que leva de volta à seção', () => {
    const enderecos = CATEGORIAS_DA_TRANSPARENCIA.map(enderecoDaSecao);
    expect(new Set(enderecos).size).toBe(CATEGORIAS_DA_TRANSPARENCIA.length);
    for (const categoria of CATEGORIAS_DA_TRANSPARENCIA) {
      const endereco = enderecoDaSecao(categoria);
      expect(endereco).toMatch(/^\/transparencia\/[a-z]+(-[a-z]+)*$/);
      expect(secaoDoEndereco(endereco.replace('/transparencia/', ''))).toBe(categoria);
    }
  });

  it('os endereços não mudam: há links para eles no portal, no painel e fora', () => {
    expect(enderecoDaSecao('LICITACOES_E_CONTRATOS')).toBe('/transparencia/licitacoes-e-contratos');
    expect(enderecoDaSecao('PLANEJAMENTO_E_PRESTACAO_DE_CONTAS')).toBe('/transparencia/planejamento-e-prestacao-de-contas');
    expect(enderecoDaSecao('OUTRAS')).toBe('/transparencia/outras-informacoes');
  });

  it('endereço que não é de seção não acha nenhuma', () => {
    for (const slug of ['nao-existe', '', 'RECEITAS_E_DESPESAS', 'pessoal/']) expect(secaoDoEndereco(slug)).toBeNull();
  });
});
