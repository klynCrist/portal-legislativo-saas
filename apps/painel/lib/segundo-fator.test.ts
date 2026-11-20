import { describe, expect, it } from 'vitest';
import { chaveManual, exigeSegundoFator } from './segundo-fator';

describe('exigeSegundoFator', () => {
  it('exige do super admin, mesmo sem órgão', () => {
    expect(exigeSegundoFator({ superAdmin: true, papeisNosOrgaos: [] })).toBe(true);
  });

  it('exige de quem é administrador em algum órgão', () => {
    expect(exigeSegundoFator({ superAdmin: false, papeisNosOrgaos: ['member', 'admin'] })).toBe(true);
    expect(exigeSegundoFator({ superAdmin: false, papeisNosOrgaos: ['owner'] })).toBe(true);
  });

  it('não exige de quem só é membro', () => {
    expect(exigeSegundoFator({ superAdmin: false, papeisNosOrgaos: ['member'] })).toBe(false);
    expect(exigeSegundoFator({ superAdmin: false, papeisNosOrgaos: [] })).toBe(false);
  });
});

describe('chaveManual', () => {
  it('extrai o segredo da URI e separa em blocos de 4', () => {
    const uri = 'otpauth://totp/Portal%20Legislativo:ana%40x.test?secret=JBSWY3DPEHPK3PXP&issuer=Portal';
    expect(chaveManual(uri)).toBe('JBSW Y3DP EHPK 3PXP');
  });
});
