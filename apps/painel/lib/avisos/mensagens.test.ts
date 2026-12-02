import type { ItemDoAlerta, ManifestacaoDoAviso, PedidoDoAviso, SolicitacaoDoAviso } from '@portal/db';
import { describe, expect, it } from 'vitest';
import { type ContextoDoAviso, montarAviso } from './mensagens';

const dia = (texto: string) => new Date(`${texto}T00:00:00Z`);

const CONTEXTO: ContextoDoAviso = {
  orgao: { nomeOficial: 'Câmara Municipal de Teste', email: 'contato@camara.test' },
  portal: 'https://camara-teste.vitrines.test',
  painel: 'https://painel.test',
};

const MANIFESTACAO: ManifestacaoDoAviso = {
  id: 'man-1',
  ano: 2026,
  numero: 3,
  protocolo: 'OUV-2026-000003',
  tipo: 'RECLAMACAO',
  situacao: 'RECEBIDA',
  anonima: false,
  nome: 'Maria da Silva',
  email: 'maria@cidada.test',
  prazo: dia('2026-12-26'),
  prorrogadaEm: null,
};

const PEDIDO: PedidoDoAviso = {
  id: 'ped-1',
  ano: 2026,
  numero: 7,
  protocolo: 'SIC-2026-000007',
  situacao: 'RESPONDIDO',
  nome: 'João Requerente',
  email: 'joao@requerente.test',
  prazo: dia('2026-12-16'),
  prorrogadoEm: null,
  decisao: 'CONCEDIDO',
  limiteDoRecurso: dia('2026-12-06'),
  recurso: { prazo: dia('2026-12-01'), decisao: null, respondidoEm: null },
};

const ATENDENTES = [
  { nome: 'Ana Admin', email: 'ana@camara.test' },
  { nome: 'Bruno Responsável', email: 'bruno@camara.test' },
];

describe('avisos ao cidadão', () => {
  it('a confirmação da Ouvidoria leva protocolo, chave, prazo e o link da consulta, e responde para o órgão', () => {
    const montagem = montarAviso({ tipo: 'MANIFESTACAO_RECEBIDA', segredo: 'CHAVE-SECRETA-32', manifestacao: MANIFESTACAO }, CONTEXTO);
    expect(montagem.ok).toBe(true);
    if (!montagem.ok) return;
    expect(montagem.email.para).toEqual(['maria@cidada.test']);
    expect(montagem.email.responderPara).toBe('contato@camara.test');
    expect(montagem.email.assunto).toBe('Manifestação recebida: OUV-2026-000003');
    expect(montagem.email.texto).toContain('Olá, Maria.');
    expect(montagem.email.texto).toContain('Chave de consulta: CHAVE-SECRETA-32');
    expect(montagem.email.texto).toContain('Prazo para a resposta: 26/12/2026');
    expect(montagem.email.texto).toContain('https://camara-teste.vitrines.test/ouvidoria/consulta');
    expect(montagem.email.texto).toContain('responda a este e-mail');
  });

  it('só a confirmação leva a chave; a resposta só avisa, sem o texto', () => {
    const concluida = montarAviso(
      { tipo: 'MANIFESTACAO_CONCLUIDA', segredo: null, manifestacao: { ...MANIFESTACAO, situacao: 'RESPONDIDA' } },
      CONTEXTO,
    );
    expect(concluida.ok && concluida.email.assunto).toBe('Manifestação respondida: OUV-2026-000003');
    expect(concluida.ok && concluida.email.texto).not.toContain('Chave de consulta');
    const arquivada = montarAviso(
      { tipo: 'MANIFESTACAO_CONCLUIDA', segredo: null, manifestacao: { ...MANIFESTACAO, situacao: 'ARQUIVADA' } },
      CONTEXTO,
    );
    expect(arquivada.ok && arquivada.email.assunto).toBe('Manifestação arquivada: OUV-2026-000003');
    // Voltou a ficar em aberto antes do envio: não avisa.
    expect(montarAviso({ tipo: 'MANIFESTACAO_CONCLUIDA', segredo: null, manifestacao: MANIFESTACAO }, CONTEXTO).ok).toBe(false);
  });

  it('sem e-mail (manifestação anônima) não há para quem enviar', () => {
    expect(
      montarAviso(
        { tipo: 'MANIFESTACAO_PRORROGADA', segredo: null, manifestacao: { ...MANIFESTACAO, anonima: true, nome: null, email: null } },
        CONTEXTO,
      ),
    ).toEqual({ ok: false, motivo: 'Sem e-mail do cidadão.' });
  });

  it('e-SIC: resposta com o prazo do recurso; recurso recebido e decidido conferem o estado do recurso', () => {
    const respondido = montarAviso({ tipo: 'PEDIDO_RESPONDIDO', segredo: null, pedido: PEDIDO }, CONTEXTO);
    expect(respondido.ok && respondido.email.texto).toContain('você pode recorrer até 06/12/2026');
    expect(respondido.ok && respondido.email.texto).toContain('https://camara-teste.vitrines.test/e-sic/consulta');
    const recebido = montarAviso({ tipo: 'RECURSO_RECEBIDO', segredo: null, pedido: PEDIDO }, CONTEXTO);
    expect(recebido.ok && recebido.email.texto).toContain('decide até 01/12/2026');
    expect(montarAviso({ tipo: 'RECURSO_DECIDIDO', segredo: null, pedido: PEDIDO }, CONTEXTO).ok).toBe(false);
    const decidido = montarAviso(
      { tipo: 'RECURSO_DECIDIDO', segredo: null, pedido: { ...PEDIDO, recurso: { ...PEDIDO.recurso!, respondidoEm: new Date() } } },
      CONTEXTO,
    );
    expect(decidido.ok && decidido.email.assunto).toBe('Recurso decidido: SIC-2026-000007');
  });

  it('sem o endereço do portal configurado, o texto orienta sem link', () => {
    const montagem = montarAviso(
      { tipo: 'PEDIDO_RECEBIDO', segredo: 'CHAVE', pedido: { ...PEDIDO, situacao: 'RECEBIDO' } },
      { ...CONTEXTO, portal: null, orgao: { ...CONTEXTO.orgao, email: null } },
    );
    expect(montagem.ok && montagem.email.texto).toContain('a consulta do e-SIC no portal');
    expect(montagem.ok && montagem.email.responderPara).toBeNull();
    expect(montagem.ok && montagem.email.texto).toContain('use os contatos do portal');
  });
});

describe('avisos a quem atende', () => {
  it('nova manifestação vai a todos os atendentes, com o link do painel e sem nome, e-mail nem texto do cidadão', () => {
    const montagem = montarAviso({ tipo: 'NOVA_MANIFESTACAO', segredo: null, manifestacao: MANIFESTACAO, atendentes: ATENDENTES }, CONTEXTO);
    expect(montagem.ok).toBe(true);
    if (!montagem.ok) return;
    expect(montagem.email.para).toEqual(['ana@camara.test', 'bruno@camara.test']);
    expect(montagem.email.responderPara).toBeNull();
    expect(montagem.email.texto).toContain('https://painel.test/ouvidoria/man-1');
    expect(montagem.email.texto).not.toContain('Maria');
    expect(montagem.email.texto).not.toContain('maria@cidada.test');
  });

  it('sem atendentes, não envia', () => {
    expect(montarAviso({ tipo: 'NOVO_PEDIDO', segredo: null, pedido: PEDIDO, atendentes: [] }, CONTEXTO).ok).toBe(false);
  });

  it('alerta de prazos: vencidos e vencendo, com o responsável e o link de cada um', () => {
    const itens: ItemDoAlerta[] = [
      { modulo: 'ouvidoria', id: 'man-1', protocolo: 'OUV-2026-000001', prazo: dia('2026-11-20'), responsavelNome: 'Ana Admin' },
      { modulo: 'recurso', id: 'ped-1', protocolo: 'SIC-2026-000007', prazo: dia('2026-11-26'), responsavelNome: null },
      { modulo: 'esic', id: 'ped-2', protocolo: 'SIC-2026-000008', prazo: dia('2026-11-28'), responsavelNome: null },
    ];
    const montagem = montarAviso(
      { tipo: 'ALERTA_DE_PRAZOS', segredo: null, atendentes: ATENDENTES, alerta: { itens, hoje: dia('2026-11-26') } },
      CONTEXTO,
    );
    expect(montagem.ok).toBe(true);
    if (!montagem.ok) return;
    expect(montagem.email.assunto).toBe('Prazos do atendimento ao cidadão: 1 vencido, 2 vencem em até 5 dias');
    expect(montagem.email.texto).toContain('- OUV-2026-000001 (Ouvidoria): venceu em 20/11/2026. Responsável: Ana Admin.');
    expect(montagem.email.texto).toContain('- SIC-2026-000007 (recurso no e-SIC): decidir até 26/11/2026 (hoje). Sem responsável.');
    expect(montagem.email.texto).toContain('vence em 28/11/2026 (em 2 dias)');
    expect(montagem.email.texto).toContain('https://painel.test/e-sic/ped-2');
    expect(
      montarAviso({ tipo: 'ALERTA_DE_PRAZOS', segredo: null, atendentes: ATENDENTES, alerta: { itens: [], hoje: dia('2026-11-26') } }, CONTEXTO).ok,
    ).toBe(false);
  });
});

const SOLICITACAO: SolicitacaoDoAviso = {
  id: 'sol-1',
  ano: 2026,
  numero: 4,
  protocolo: 'LGPD-2026-000004',
  situacao: 'RECEBIDA',
  direito: 'CONFIRMACAO_E_ACESSO',
  nome: 'Rita Titular',
  email: 'rita@titular.test',
  prazo: dia('2026-12-11'),
  decisao: null,
};

describe('avisos da LGPD', () => {
  it('a confirmação leva protocolo, chave, prazo e o aviso de que a identidade pode ser conferida', () => {
    const montagem = montarAviso({ tipo: 'SOLICITACAO_RECEBIDA', segredo: 'CHAVE-DA-RITA', solicitacao: SOLICITACAO }, CONTEXTO);
    expect(montagem.ok).toBe(true);
    if (!montagem.ok) return;
    expect(montagem.email.para).toEqual(['rita@titular.test']);
    expect(montagem.email.assunto).toBe('Solicitação sobre seus dados recebida: LGPD-2026-000004');
    expect(montagem.email.texto).toContain('Chave de consulta: CHAVE-DA-RITA');
    expect(montagem.email.texto).toContain('Prazo para a resposta: 11/12/2026 (Lei 13.709/2018, art. 19)');
    expect(montagem.email.texto).toContain('https://camara-teste.vitrines.test/privacidade/solicitacao/consulta');
    expect(montagem.email.texto).toContain('confirme a sua identidade');
  });

  it('a resposta só avisa e lembra da ANPD; antes de respondida, não sai', () => {
    expect(montarAviso({ tipo: 'SOLICITACAO_RESPONDIDA', segredo: null, solicitacao: SOLICITACAO }, CONTEXTO).ok).toBe(false);
    const respondida = montarAviso(
      { tipo: 'SOLICITACAO_RESPONDIDA', segredo: null, solicitacao: { ...SOLICITACAO, situacao: 'RESPONDIDA', decisao: 'ATENDIDA' } },
      CONTEXTO,
    );
    expect(respondida.ok && respondida.email.texto).toContain('Autoridade Nacional de Proteção de Dados');
    expect(respondida.ok && respondida.email.texto).not.toContain('Chave de consulta');
  });

  it('solicitação nova vai a quem atende e ao encarregado, sem repetir endereço', () => {
    const montagem = montarAviso(
      { tipo: 'NOVA_SOLICITACAO', segredo: null, solicitacao: SOLICITACAO, atendentes: ATENDENTES },
      { ...CONTEXTO, orgao: { ...CONTEXTO.orgao, encarregadoEmail: 'Ana@Camara.test' } },
    );
    expect(montagem.ok && montagem.email.para).toEqual(['ana@camara.test', 'bruno@camara.test']);
    const comEncarregado = montarAviso(
      { tipo: 'NOVA_SOLICITACAO', segredo: null, solicitacao: SOLICITACAO, atendentes: [] },
      { ...CONTEXTO, orgao: { ...CONTEXTO.orgao, encarregadoEmail: 'dpo@camara.test' } },
    );
    expect(comEncarregado.ok && comEncarregado.email.para).toEqual(['dpo@camara.test']);
    expect(comEncarregado.ok && comEncarregado.email.texto).toContain('https://painel.test/lgpd/sol-1');
    expect(comEncarregado.ok && comEncarregado.email.texto).not.toContain('Rita');
  });

  it('o alerta de prazos aponta a solicitação na caixa da LGPD', () => {
    const montagem = montarAviso(
      {
        tipo: 'ALERTA_DE_PRAZOS',
        segredo: null,
        atendentes: ATENDENTES,
        alerta: {
          itens: [{ modulo: 'lgpd', id: 'sol-1', protocolo: 'LGPD-2026-000004', prazo: dia('2026-11-27'), responsavelNome: null }],
          hoje: dia('2026-11-26'),
        },
      },
      CONTEXTO,
    );
    expect(montagem.ok && montagem.email.texto).toContain('- LGPD-2026-000004 (LGPD): vence em 27/11/2026 (amanhã).');
    expect(montagem.ok && montagem.email.texto).toContain('https://painel.test/lgpd/sol-1');
  });
});

it('registro que sumiu não vira e-mail', () => {
  expect(montarAviso({ tipo: 'PEDIDO_PRORROGADO', segredo: null, pedido: null }, CONTEXTO)).toEqual({
    ok: false,
    motivo: 'O registro do aviso não existe mais.',
  });
});
