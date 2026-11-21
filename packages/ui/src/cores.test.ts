import { describe, expect, it } from 'vitest';
import {
  BRANCO,
  CONTRASTE_MINIMO,
  contraste,
  corDeTextoPara,
  escurecerAteContraste,
  hexParaRgb,
  PRETO,
  TEMA_PADRAO,
  temaAcessivel,
} from './cores';

describe('contraste', () => {
  it('preto e branco dão 21:1', () => {
    expect(contraste(PRETO, BRANCO)).toBeCloseTo(21, 5);
  });

  it('a ordem das cores não importa', () => {
    expect(contraste('#1e3a8a', BRANCO)).toBeCloseTo(contraste(BRANCO, '#1e3a8a'), 10);
  });

  it('aceita #rgb e recusa valores inválidos', () => {
    expect(hexParaRgb('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexParaRgb('azul')).toBeNull();
    expect(contraste('azul', BRANCO)).toBe(1);
  });
});

describe('corDeTextoPara', () => {
  it('branco sobre cores escuras', () => {
    expect(corDeTextoPara('#14532d')).toBe(BRANCO);
  });

  it('preto sobre cores claras', () => {
    expect(corDeTextoPara('#fde047')).toBe(PRETO);
  });

  it.each(['#777777', '#2563eb', '#16a34a', '#dc2626', '#f59e0b', '#06b6d4'])(
    'o texto escolhido sempre passa no AA sobre %s',
    (fundo) => {
      expect(contraste(fundo, corDeTextoPara(fundo))).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
    },
  );
});

describe('escurecerAteContraste', () => {
  it('mantém a cor que já passa', () => {
    expect(escurecerAteContraste('#14532d')).toBe('#14532d');
  });

  it('escurece cores claras até passar sobre o branco', () => {
    const escura = escurecerAteContraste('#fde047');
    expect(contraste(escura, BRANCO)).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
  });
});

describe('temaAcessivel', () => {
  it('usa o padrão quando a cor falta ou é inválida', () => {
    expect(temaAcessivel(null, 'nao-e-cor').primaria).toBe(TEMA_PADRAO.primaria);
    expect(temaAcessivel(null, 'nao-e-cor').destaque).toBe(TEMA_PADRAO.destaque);
  });

  it('todas as combinações de texto do tema passam no AA', () => {
    const tema = temaAcessivel('#facc15', '#22d3ee');
    expect(contraste(tema.primaria, tema.textoSobrePrimaria)).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
    expect(contraste(tema.destaque, tema.textoSobreDestaque)).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
    expect(contraste(tema.primariaParaTexto, BRANCO)).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
  });
});
