import { describe, expect, it } from 'vitest';
import { cabecalhosDeMoldura, decidirRota, normalizarHost, origemDoPainel } from './roteamento';

const PAINEL = 'http://localhost:3000';

describe('normalizarHost', () => {
  it('passa para minúsculas e remove a porta', () => {
    expect(normalizarHost('Camara-Teste.LOCALHOST:3001')).toBe('camara-teste.localhost');
  });

  it('remove o ponto final do FQDN', () => {
    expect(normalizarHost('www.camarax.mt.gov.br.')).toBe('www.camarax.mt.gov.br');
  });

  it.each([null, '', 'a/b', '[::1]:3001', 'camara_x.gov.br', '-camara.gov.br'])(
    'rejeita host inválido: %s',
    (host) => {
      expect(normalizarHost(host)).toBeNull();
    },
  );
});

describe('decidirRota', () => {
  it.each(['/admin', '/admin/noticias', '/login', '/LOGIN/', '/Admin/'])(
    'redireciona %s para o login do painel com o domínio de origem',
    (caminho) => {
      expect(decidirRota('camarax.gov.br', caminho, PAINEL)).toEqual({
        tipo: 'redirecionar',
        destino: 'http://localhost:3000/login?dominio=camarax.gov.br',
      });
    },
  );

  it('redireciona para o painel mesmo com host inválido, sem o domínio', () => {
    expect(decidirRota('host inválido', '/admin', PAINEL)).toEqual({
      tipo: 'redirecionar',
      destino: 'http://localhost:3000/login',
    });
  });

  it('não confunde rotas parecidas com as do painel', () => {
    expect(decidirRota('camarax.gov.br', '/administracao', PAINEL)).toEqual({
      tipo: 'reescrever',
      caminho: '/camarax.gov.br/administracao',
    });
  });

  it('reescreve a home para a rota do órgão', () => {
    expect(decidirRota('camarax.gov.br', '/', PAINEL)).toEqual({
      tipo: 'reescrever',
      caminho: '/camarax.gov.br',
    });
  });

  it('o órgão vem do host, nunca do caminho', () => {
    expect(decidirRota('camarax.gov.br', '/camaray.gov.br/noticias', PAINEL)).toEqual({
      tipo: 'reescrever',
      caminho: '/camarax.gov.br/camaray.gov.br/noticias',
    });
  });

  it('rejeita requisição sem host válido', () => {
    expect(decidirRota(null, '/noticias', PAINEL)).toEqual({ tipo: 'rejeitar' });
  });
});

describe('moldura (iframe)', () => {
  it('a vitrine não aparece dentro de outros sites', () => {
    expect(cabecalhosDeMoldura('/ouvidoria', PAINEL)).toEqual({
      'Content-Security-Policy': "frame-ancestors 'none'",
      'X-Frame-Options': 'DENY',
    });
    expect(cabecalhosDeMoldura('/', PAINEL)['X-Frame-Options']).toBe('DENY');
  });

  it('a prévia do construtor aceita só a moldura do painel', () => {
    expect(cabecalhosDeMoldura('/previa', 'https://app.exemplo.test/login')).toEqual({
      'Content-Security-Policy': 'frame-ancestors https://app.exemplo.test',
    });
    expect(cabecalhosDeMoldura('/Previa/', PAINEL)['Content-Security-Policy']).toBe('frame-ancestors http://localhost:3000');
    // Página parecida não ganha a exceção.
    expect(cabecalhosDeMoldura('/previa/outra', PAINEL)['X-Frame-Options']).toBe('DENY');
  });

  it('sem um PAINEL_URL válido, nem a prévia aceita moldura', () => {
    expect(origemDoPainel('não é endereço')).toBeNull();
    expect(cabecalhosDeMoldura('/previa', 'não é endereço')['X-Frame-Options']).toBe('DENY');
  });
});
