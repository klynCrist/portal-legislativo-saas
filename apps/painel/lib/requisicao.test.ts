import { describe, expect, it } from 'vitest';
import { enderecoNaVitrine, ipDaRequisicao } from './requisicao';

describe('ipDaRequisicao', () => {
  it('prefere o IP da Cloudflare, depois o primeiro do x-forwarded-for', () => {
    expect(ipDaRequisicao(new Headers({ 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '10.0.0.1' }))).toBe('203.0.113.9');
    expect(ipDaRequisicao(new Headers({ 'x-forwarded-for': '198.51.100.4, 10.0.0.1' }))).toBe('198.51.100.4');
    expect(ipDaRequisicao(new Headers({ 'x-real-ip': '198.51.100.5' }))).toBe('198.51.100.5');
    expect(ipDaRequisicao(new Headers())).toBeNull();
  });
});

describe('enderecoNaVitrine', () => {
  it('monta o endereço pelo modelo com {slug}', () => {
    expect(enderecoNaVitrine('camara-teste', '/noticias/x', 'http://{slug}.localhost:3001')).toBe(
      'http://camara-teste.localhost:3001/noticias/x',
    );
    expect(enderecoNaVitrine('camara-teste', '/', 'https://{slug}.portais.test/')).toBe('https://camara-teste.portais.test/');
  });

  it('sem modelo válido, não há link', () => {
    expect(enderecoNaVitrine('camara-teste', '/', undefined)).toBeNull();
    expect(enderecoNaVitrine('camara-teste', '/', 'https://portais.test')).toBeNull();
  });
});
