import { describe, expect, it } from 'vitest';
import { FUNCOES, funcaoDoFormulario, lerFormularioDeComissao } from './comissoes';

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  for (const [campo, valor] of Object.entries({ nome: 'Comissão de Finanças e Orçamento', ativa: 'sim', ...campos })) {
    dados.set(campo, valor);
  }
  return dados;
}

describe('formulário de comissão', () => {
  it('lê os campos e tira o slug do nome', () => {
    expect(lerFormularioDeComissao(formulario({ descricao: ' Analisa o orçamento. ', ordem: '2' }))).toEqual({
      ok: true,
      slug: 'comissao-de-financas-e-orcamento',
      dados: { nome: 'Comissão de Finanças e Orçamento', descricao: 'Analisa o orçamento.', ativa: true, ordem: 2 },
    });
    expect(lerFormularioDeComissao(formulario({ ativa: 'nao' }))).toMatchObject({ ok: true, dados: { ativa: false, ordem: 0 } });
  });

  it('recusa nome curto ou sem letras e situação desconhecida', () => {
    expect(lerFormularioDeComissao(formulario({ nome: 'CC' }))).toMatchObject({ ok: false, erros: { nome: expect.any(String) } });
    expect(lerFormularioDeComissao(formulario({ nome: '!!!' }))).toMatchObject({
      ok: false,
      erros: { nome: 'O nome precisa ter letras ou números.' },
    });
    expect(lerFormularioDeComissao(formulario({ ativa: 'talvez' }))).toMatchObject({ ok: false, erros: { ativa: expect.any(String) } });
  });

  it('funções na ordem do portal; só aceita as que existem', () => {
    expect(FUNCOES.map((funcao) => funcao.valor)).toEqual(['PRESIDENTE', 'VICE_PRESIDENTE', 'RELATOR', 'MEMBRO']);
    expect(funcaoDoFormulario('RELATOR')).toBe('RELATOR');
    expect(funcaoDoFormulario('relator')).toBeNull();
    expect(funcaoDoFormulario(null)).toBeNull();
  });
});
