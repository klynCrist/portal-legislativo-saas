/** Banco dos testes de integração: cluster próprio e descartável, separado do de desenvolvimento. */
export const PORTA_TESTE = 54339;
export const BANCO_TESTE = 'portal_teste';
export const SENHAS_TESTE = {
  owner: 'teste_owner',
  app: 'teste_app',
  plataforma: 'teste_plataforma',
  vitrine: 'teste_vitrine',
};

const url = (usuario: string, senha: string) =>
  `postgresql://${usuario}:${senha}@localhost:${PORTA_TESTE}/${BANCO_TESTE}`;

export const URLS_TESTE = {
  owner: url('portal_owner', SENHAS_TESTE.owner),
  app: url('portal_app', SENHAS_TESTE.app),
  plataforma: url('portal_plataforma', SENHAS_TESTE.plataforma),
  vitrine: url('portal_vitrine', SENHAS_TESTE.vitrine),
};
