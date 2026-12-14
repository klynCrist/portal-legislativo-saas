import { describe, expect, it } from 'vitest';
import { lerNumeroContavel, textoDaContagem } from './numeros';

describe('lerNumeroContavel', () => {
  it('separa o número do texto em volta, no jeito brasileiro', () => {
    expect(lerNumeroContavel('5.000')).toEqual({ antes: '', valor: 5000, casas: 0, agrupado: true, depois: '' });
    expect(lerNumeroContavel('98%')).toEqual({ antes: '', valor: 98, casas: 0, agrupado: false, depois: '%' });
    expect(lerNumeroContavel('R$ 1,2 mi')).toEqual({ antes: 'R$ ', valor: 1.2, casas: 1, agrupado: false, depois: ' mi' });
    expect(lerNumeroContavel('+1.234.567,89')).toEqual({ antes: '+', valor: 1234567.89, casas: 2, agrupado: true, depois: '' });
  });

  it('número fora do formato ou sem algarismo fica sem animação', () => {
    expect(lerNumeroContavel('1.5')).toBeNull();
    expect(lerNumeroContavel('2,5,3')).toBeNull();
    expect(lerNumeroContavel('muitos')).toBeNull();
  });
});

describe('textoDaContagem', () => {
  it('começa do zero com o mesmo formato e termina no texto original', () => {
    const milhar = lerNumeroContavel('5.000');
    const decimal = lerNumeroContavel('R$ 1,2 mi');
    if (!milhar || !decimal) throw new Error('números de teste não foram lidos');
    expect(textoDaContagem(milhar, 0)).toBe('0');
    expect(textoDaContagem(milhar, 1)).toBe('5.000');
    expect(textoDaContagem(decimal, 0)).toBe('R$ 0,0 mi');
    expect(textoDaContagem(decimal, 1)).toBe('R$ 1,2 mi');
  });

  it('sobe sem passar do valor e respeita os limites do progresso', () => {
    const numero = lerNumeroContavel('1.000');
    if (!numero) throw new Error('número de teste não foi lido');
    const meio = Number(textoDaContagem(numero, 0.5).replace('.', ''));
    expect(meio).toBeGreaterThan(500);
    expect(meio).toBeLessThan(1000);
    expect(textoDaContagem(numero, 7)).toBe('1.000');
    expect(textoDaContagem(numero, -1)).toBe('0');
  });
});
