import { describe, expect, it } from 'vitest';
import { lerCores, razaoDeContraste, resumoDoTema } from './identidade';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  for (const [nome, valor] of Object.entries(campos)) dados.set(nome, valor);
  return dados;
}

describe('cores do formulário', () => {
  it('aceita #rrggbb e guarda em minúsculas', () => {
    expect(lerCores(formulario({ corPrimaria: ' #1E3A8A ', corDestaque: '#B45309' }))).toEqual({
      ok: true,
      corPrimaria: '#1e3a8a',
      corDestaque: '#b45309',
    });
  });

  it('recusa o que não é cor, campo a campo', () => {
    const leitura = lerCores(formulario({ corPrimaria: 'azul', corDestaque: '#fff' }));
    expect(leitura.ok).toBe(false);
    if (!leitura.ok) expect(Object.keys(leitura.erros).sort()).toEqual(['corDestaque', 'corPrimaria']);
  });
});

describe('prévia do tema', () => {
  it('qualquer cor escolhida dá texto legível: o tema ajusta o texto e escurece os links', () => {
    for (const [primaria, destaque] of [
      ['#1e3a8a', '#b45309'],
      ['#ffff00', '#00ffff'],
      ['#777777', '#888888'],
      ['#22c55e', '#f43f5e'],
      ['#000000', '#ffffff'],
    ] as const) {
      const resumo = resumoDoTema(primaria, destaque);
      expect(resumo.passa, `${primaria} / ${destaque}`).toBe(true);
      expect(resumo.contrastes.forteNoFundoClaro).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('cor clara: texto preto sobre ela e um tom mais escuro para os links', () => {
    const resumo = resumoDoTema('#ffff00', '#1e3a8a');
    expect(resumo.textoSobrePrimaria).toBe('#000000');
    expect(resumo.forte).not.toBe('#ffff00');
  });

  it('mostra a razão de contraste sem arredondar para cima', () => {
    expect(razaoDeContraste(4.49)).toBe('4,4:1');
    expect(razaoDeContraste(7.06)).toBe('7,0:1');
  });
});
