import { describe, expect, it } from 'vitest';
import { contextoDoOrgao, esperaDaTentativa, horaDoAlerta } from './trabalhador';

describe('envio dos avisos', () => {
  it('espera mais a cada tentativa, até 3 horas', () => {
    expect([1, 2, 3, 4, 5, 9].map((tentativas) => esperaDaTentativa(tentativas) / 60_000)).toEqual([1, 5, 15, 60, 180, 180]);
  });

  it('o alerta do dia sai a partir das 7h no fuso do órgão', () => {
    // 10h50 UTC = 6h50 em Cuiabá e 7h50 em Brasília.
    const agora = new Date('2026-11-26T10:50:00Z');
    expect(horaDoAlerta(agora, 'America/Cuiaba')).toBe(false);
    expect(horaDoAlerta(agora, 'America/Sao_Paulo')).toBe(true);
  });

  it('links: domínio próprio verificado ou o endereço padrão da vitrine, e o painel', () => {
    const ambiente = { URL_DA_VITRINE: 'https://{slug}.vitrines.test/', BETTER_AUTH_URL: 'https://painel.test/' };
    const orgao = { id: 'o', slug: 'camara-x', nomeOficial: 'Câmara X', uf: 'MT', email: null, encarregadoEmail: null, dominio: null };
    expect(contextoDoOrgao(orgao, ambiente)).toMatchObject({ portal: 'https://camara-x.vitrines.test', painel: 'https://painel.test' });
    expect(contextoDoOrgao({ ...orgao, dominio: 'camarax.mt.leg.br' }, ambiente).portal).toBe('https://camarax.mt.leg.br');
    expect(contextoDoOrgao(orgao, {})).toMatchObject({ portal: null, painel: null });
  });
});
