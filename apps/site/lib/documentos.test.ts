import { describe, expect, it } from 'vitest';
import { enderecoDoDocumento, tituloDoDocumento } from './documentos';

describe('documentos', () => {
  it('escreve o título com o número no padrão brasileiro', () => {
    expect(tituloDoDocumento({ tipo: 'Lei Ordinária', numero: 1245, ano: 2026 })).toBe('Lei Ordinária nº 1.245/2026');
    expect(tituloDoDocumento({ tipo: 'Requerimento', numero: 12, ano: 2026 })).toBe('Requerimento nº 12/2026');
  });

  it('monta o endereço permanente', () => {
    expect(enderecoDoDocumento({ tipoSlug: 'lei-ordinaria', numero: 1245, ano: 2026 })).toBe('/documentos/lei-ordinaria/2026/1245');
  });
});
