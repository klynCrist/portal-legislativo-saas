/**
 * Fase 5c: avisos por e-mail e módulos por contrato. Vitrine e painel enfileiram o
 * aviso na mesma transação do atendimento; o envio (painel) reserva, marca o resultado
 * e apaga a chave de consulta. A vitrine não lê a fila nem enfileira aviso de registro
 * cuja chave não apresentou.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  abrirSegredo,
  type AutorDaAlteracao,
  alertaDoDiaExiste,
  atendentesDoOrgao,
  comOrgao,
  type DadosDaManifestacao,
  type DadosDoPedido,
  decidirRecurso,
  descartarAvisosVencidos,
  enfileirarAlertaDoDia,
  enfileirarNaVitrine,
  hashDaChave,
  implantarOrgao,
  itensDoAlertaDePrazos,
  MODULOS_NATIVOS,
  marcarAvisoEnviado,
  marcarFalhaDoAviso,
  modulosDoOrgao,
  obterPrisma,
  obterPrismaPlataforma,
  prorrogarPrazo,
  RESERVA_DO_ENVIO_MINUTOS,
  recorrer,
  registrarManifestacao,
  registrarPedido,
  reservarAvisos,
  responderManifestacao,
  responderPedido,
  somarDias,
  temRegistrosNoPortal,
} from '../src';
import { URLS_TESTE } from './ambiente';

const A = 'orgao-avisos-a';
const B = 'orgao-avisos-b';
const AUTOR: AutorDaAlteracao = { usuarioId: 'atende-1', nome: 'Pessoa que Atende', email: 'atende@a.test', ip: '203.0.113.9' };
const MINUTO = 60_000;

const dia = (texto: string) => new Date(`${texto}T00:00:00Z`);
const hojeUtc = () => dia(new Date().toISOString().slice(0, 10));

function manifestacao(dados: Partial<DadosDaManifestacao> = {}): DadosDaManifestacao {
  return {
    tipo: 'RECLAMACAO',
    anonima: false,
    nome: 'Maria Cidadã',
    email: 'maria@cidada.test',
    telefone: null,
    assunto: 'Iluminação da praça',
    mensagem: 'As lâmpadas da praça central estão apagadas há uma semana.',
    ip: '198.51.100.40',
    ...dados,
  };
}

const ANONIMA: Partial<DadosDaManifestacao> = { anonima: true, nome: null, email: null };

const PEDIDO: DadosDoPedido = {
  nome: 'João Requerente',
  email: 'joao@requerente.test',
  telefone: null,
  pedido: 'Quero a lista de diárias pagas aos vereadores em 2026.',
  ip: '198.51.100.41',
};

const comoVitrine = () => {
  process.env.DATABASE_URL = URLS_TESTE.vitrine;
};
const comoPainel = () => {
  process.env.DATABASE_URL = URLS_TESTE.app;
};

/** A fila vista pela plataforma (ignora o RLS), na ordem em que entrou. */
async function filaDe(orgaoId: string) {
  return obterPrismaPlataforma().avisoEmail.findMany({ where: { orgaoId }, orderBy: [{ criadoEm: 'asc' }, { tipo: 'asc' }] });
}

async function idPeloProtocolo(orgaoId: string, protocolo: string): Promise<string> {
  const [canal, ano, numero] = protocolo.split('-');
  const onde = { orgaoId, ano: Number(ano), numero: Number(numero) };
  const p = obterPrismaPlataforma();
  const linha =
    canal === 'OUV'
      ? await p.manifestacao.findFirst({ where: onde, select: { id: true } })
      : await p.pedidoDeInformacao.findFirst({ where: onde, select: { id: true } });
  if (!linha) throw new Error(`${protocolo} não encontrado`);
  return linha.id;
}

let identificada = { protocolo: '', chave: '', id: '' };
let anonima = { protocolo: '', id: '' };
let pedido = { protocolo: '', chave: '', id: '' };

beforeAll(async () => {
  const p = obterPrismaPlataforma();
  for (const [id, n] of [
    [A, '83'],
    [B, '84'],
  ] as const) {
    await implantarOrgao(p, { id, nome: `Câmara ${id}`, slug: id, cnpj: `00.000.000/0000-${n}`, uf: 'MT', municipio: id });
  }
  // Quem atende em A: responsável e administradora; membro e conta bloqueada não recebem.
  for (const [usuario, papel, banido] of [
    ['dono', 'owner', false],
    ['admin', 'admin', false],
    ['membro', 'member', false],
    ['banido', 'admin', true],
  ] as const) {
    await p.user.create({ data: { id: `avisos-${usuario}`, name: `Pessoa ${usuario}`, email: `${usuario}@avisos-a.test`, banned: banido } });
    await p.member.create({
      data: { id: `avisos-membro-${usuario}`, organizationId: A, userId: `avisos-${usuario}`, role: papel, createdAt: new Date() },
    });
  }
});

afterAll(async () => {
  comoPainel();
  await obterPrismaPlataforma().contrato.updateMany({ where: { orgaoId: A }, data: { esic: 'NATIVO', esicLink: null } });
  await obterPrisma().$disconnect();
  await obterPrismaPlataforma().$disconnect();
});

describe('a vitrine enfileira junto com o registro', () => {
  it('manifestação identificada: aviso a quem atende e confirmação com a chave; anônima: só a quem atende', async () => {
    comoVitrine();
    const agora = new Date();
    const recebida = await registrarManifestacao(A, manifestacao(), hojeUtc(), agora);
    const semNome = await registrarManifestacao(A, manifestacao(ANONIMA), hojeUtc(), agora);
    identificada = { ...recebida, id: await idPeloProtocolo(A, recebida.protocolo) };
    anonima = { protocolo: semNome.protocolo, id: await idPeloProtocolo(A, semNome.protocolo) };

    const fila = await filaDe(A);
    expect(fila.filter((a) => a.referenciaId === identificada.id).map((a) => [a.tipo, abrirSegredo(a.segredo)])).toEqual([
      ['MANIFESTACAO_RECEBIDA', recebida.chave],
      ['NOVA_MANIFESTACAO', null],
    ]);
    // Na fila, a chave só cifrada: nem o texto puro nem nada que o contenha.
    const guardada = fila.find((a) => a.tipo === 'MANIFESTACAO_RECEBIDA' && a.referenciaId === identificada.id)?.segredo ?? '';
    expect(guardada).toMatch(/^v1:/);
    expect(guardada).not.toContain(recebida.chave);
    // Sem a chave privada, não abre.
    expect(abrirSegredo(guardada, {})).toBeNull();
    expect(fila.filter((a) => a.referenciaId === anonima.id).map((a) => a.tipo)).toEqual(['NOVA_MANIFESTACAO']);
    // Datas em UTC, como o Prisma grava (o padrão do banco usaria o fuso da sessão).
    expect(Math.abs((fila[0]?.criadoEm.getTime() ?? 0) - agora.getTime())).toBeLessThan(1000);
  });

  it('pedido, resposta, recurso e decisão: cada passo com o seu aviso', async () => {
    comoVitrine();
    const recebido = await registrarPedido(A, PEDIDO, hojeUtc());
    pedido = { ...recebido, id: await idPeloProtocolo(A, recebido.protocolo) };
    comoPainel();
    await responderPedido(A, AUTOR, pedido.id, { decisao: 'NEGADO', resposta: 'Informação sob sigilo.', arquivoId: null }, hojeUtc());
    comoVitrine();
    expect((await recorrer(A, pedido.protocolo, pedido.chave, 'Discordo: a informação é pública.', hojeUtc())).ok).toBe(true);
    comoPainel();
    await decidirRecurso(A, AUTOR, pedido.id, { decisao: 'PROVIDO', resposta: 'Informação liberada.', arquivoId: null });

    const doPedido = (await filaDe(A)).filter((a) => a.referenciaId === pedido.id);
    expect(doPedido.map((a) => a.tipo).sort()).toEqual(
      ['NOVO_PEDIDO', 'PEDIDO_RECEBIDO', 'PEDIDO_RESPONDIDO', 'NOVO_RECURSO', 'RECURSO_RECEBIDO', 'RECURSO_DECIDIDO'].sort(),
    );
    // Só a confirmação leva a chave.
    expect(doPedido.filter((a) => a.segredo).map((a) => [a.tipo, abrirSegredo(a.segredo)])).toEqual([['PEDIDO_RECEBIDO', pedido.chave]]);
  });

  it('não lê nem altera a fila, nem enfileira aviso de registro cuja chave não tem', async () => {
    comoVitrine();
    await expect(comOrgao(A, (tx) => tx.avisoEmail.findFirst())).rejects.toThrow(/permission denied/i);
    await expect(comOrgao(A, (tx) => tx.avisoEmail.updateMany({ data: { tentativas: 9 } }))).rejects.toThrow(/permission denied/i);
    // Sem a chave na transação, o pedido não existe para a vitrine: a política recusa.
    await expect(comOrgao(A, (tx) => enfileirarNaVitrine(tx, A, 'NOVO_PEDIDO', pedido.id, new Date()))).rejects.toThrow(
      /row-level security/i,
    );
    // Com a chave, ainda assim só os tipos da vitrine (a resposta é do painel).
    await expect(
      comOrgao(A, async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.chave_consulta', ${hashDaChave(pedido.chave)}, true)`;
        await tx.$executeRaw`
          INSERT INTO aviso_email (id, orgao_id, tipo, referencia_id)
          VALUES ('aviso-forjado', ${A}, 'PEDIDO_RESPONDIDO'::"TipoDeAviso", ${pedido.id})`;
      }),
    ).rejects.toThrow(/row-level security/i);
  });
});

describe('o painel avisa o cidadão que deu e-mail', () => {
  it('prorrogar e responder avisam a identificada; a anônima, não', async () => {
    comoPainel();
    await prorrogarPrazo(A, AUTOR, identificada.id, 'Precisamos ouvir a secretaria de obras.');
    await prorrogarPrazo(A, AUTOR, anonima.id, 'Precisamos ouvir a secretaria de obras.');
    await responderManifestacao(A, AUTOR, identificada.id, 'As lâmpadas foram trocadas.');
    const fila = await filaDe(A);
    expect(fila.filter((a) => a.referenciaId === identificada.id).map((a) => a.tipo)).toEqual([
      'MANIFESTACAO_RECEBIDA',
      'NOVA_MANIFESTACAO',
      'MANIFESTACAO_PRORROGADA',
      'MANIFESTACAO_CONCLUIDA',
    ]);
    expect(fila.filter((a) => a.referenciaId === anonima.id).map((a) => a.tipo)).toEqual(['NOVA_MANIFESTACAO']);
  });
});

describe('envio', () => {
  it('reserva e conta a tentativa; o mesmo aviso não sai duas vezes ao mesmo tempo', async () => {
    comoPainel();
    const agora = new Date(Date.now() + 1000);
    const pendentes = (await filaDe(A)).length;
    const reservados = await reservarAvisos(A, agora, 100);
    expect(reservados).toHaveLength(pendentes);
    expect(reservados.every((aviso) => aviso.tentativas === 1)).toBe(true);
    expect(await reservarAvisos(A, agora, 100)).toEqual([]);
    // Passada a reserva (o envio caiu no meio), o aviso volta para a fila.
    const depois = new Date(agora.getTime() + (RESERVA_DO_ENVIO_MINUTOS + 1) * MINUTO);
    expect(await reservarAvisos(A, depois, 1)).toHaveLength(1);
  });

  it('enviado apaga a chave; falha agenda nova tentativa ou desiste, também sem a chave', async () => {
    comoPainel();
    const fila = await filaDe(A);
    const confirmacao = fila.find((a) => a.tipo === 'MANIFESTACAO_RECEBIDA');
    const doPedido = fila.find((a) => a.tipo === 'PEDIDO_RECEBIDO');
    if (!confirmacao || !doPedido) throw new Error('avisos de recebimento não encontrados');

    await marcarAvisoEnviado(A, confirmacao.id, 1, new Date());
    const p = obterPrismaPlataforma();
    expect(await p.avisoEmail.findUnique({ where: { id: confirmacao.id } })).toMatchObject({
      segredo: null,
      destinatarios: 1,
      enviadoEm: expect.any(Date),
    });

    const proxima = new Date(Date.now() + 5 * MINUTO);
    await marcarFalhaDoAviso(A, doPedido.id, 'Servidor SMTP fora do ar', proxima, new Date());
    const depoisDaFalha = await p.avisoEmail.findUnique({ where: { id: doPedido.id } });
    expect(abrirSegredo(depoisDaFalha?.segredo ?? null)).toBe(pedido.chave);
    expect(depoisDaFalha).toMatchObject({
      ultimoErro: 'Servidor SMTP fora do ar',
      proximaTentativaEm: proxima,
      descartadoEm: null,
    });
    await marcarFalhaDoAviso(A, doPedido.id, 'Servidor SMTP fora do ar', null, new Date());
    expect(await p.avisoEmail.findUnique({ where: { id: doPedido.id } })).toMatchObject({ segredo: null, descartadoEm: expect.any(Date) });
  });

  it('o que não saiu a tempo é descartado; a fila de um órgão não aparece para outro', async () => {
    comoPainel();
    expect(await comOrgao(B, (tx) => tx.avisoEmail.count())).toBe(0);
    expect(await reservarAvisos(B, new Date(Date.now() + 60 * MINUTO), 100)).toEqual([]);
    const descartados = await descartarAvisosVencidos(A, new Date(Date.now() + MINUTO), new Date());
    expect(descartados).toBeGreaterThan(0);
    const restantes = (await filaDe(A)).filter((a) => !a.enviadoEm && !a.descartadoEm);
    expect(restantes).toEqual([]);
    expect((await filaDe(A)).some((a) => a.segredo)).toBe(false);
  });
});

describe('quem atende e o alerta de prazos', () => {
  it('responsável e administradores com conta ativa; membro e conta bloqueada, não', async () => {
    comoPainel();
    expect((await atendentesDoOrgao(A)).map((pessoa) => pessoa.email).sort()).toEqual(['admin@avisos-a.test', 'dono@avisos-a.test']);
    expect(await atendentesDoOrgao(B)).toEqual([]);
  });

  it('vencidos e vencendo, do prazo mais curto; o alerta do dia entra uma vez só', async () => {
    const hoje = hojeUtc();
    comoVitrine();
    // Prazo de 30 dias: recebida há 28 vence em 2 dias; há 40, venceu há 10.
    const vencendo = await registrarManifestacao(B, manifestacao(ANONIMA), somarDias(hoje, -28));
    const vencida = await registrarManifestacao(B, manifestacao(ANONIMA), somarDias(hoje, -40));
    await registrarManifestacao(B, manifestacao(ANONIMA), hoje);
    comoPainel();
    const itens = await itensDoAlertaDePrazos(B, hoje);
    expect(itens.map((item) => [item.protocolo, item.modulo])).toEqual([
      [vencida.protocolo, 'ouvidoria'],
      [vencendo.protocolo, 'ouvidoria'],
    ]);
    expect(await alertaDoDiaExiste(B, hoje)).toBe(false);
    expect(await enfileirarAlertaDoDia(B, hoje, new Date())).toBe(true);
    expect(await enfileirarAlertaDoDia(B, hoje, new Date())).toBe(false);
    expect(await alertaDoDiaExiste(B, hoje)).toBe(true);
  });
});

describe('módulos por contrato', () => {
  it('no portal por padrão; externo exige link https; painel e vitrine leem, e só a plataforma muda', async () => {
    comoPainel();
    expect(await modulosDoOrgao(A)).toEqual(MODULOS_NATIVOS);
    const p = obterPrismaPlataforma();
    await expect(p.contrato.updateMany({ where: { orgaoId: A }, data: { esic: 'EXTERNO' } })).rejects.toThrow(/contrato_link_do_esic/);
    await expect(
      p.contrato.updateMany({ where: { orgaoId: A }, data: { esic: 'EXTERNO', esicLink: 'http://sic.test' } }),
    ).rejects.toThrow(/contrato_link_do_esic/);
    await p.contrato.updateMany({ where: { orgaoId: A }, data: { esic: 'EXTERNO', esicLink: 'https://falabr.cgu.gov.br/' } });

    expect((await modulosDoOrgao(A)).esic).toEqual({ modo: 'EXTERNO', link: 'https://falabr.cgu.gov.br/' });
    comoVitrine();
    expect(await modulosDoOrgao(A)).toEqual({ ...MODULOS_NATIVOS, esic: { modo: 'EXTERNO', link: 'https://falabr.cgu.gov.br/' } });
    comoPainel();
    await expect(comOrgao(A, (tx) => tx.contrato.updateMany({ data: { esic: 'NATIVO' } }))).rejects.toThrow(/permission denied/i);
  });

  it('registros recebidos pelo portal mantêm a caixa no painel', async () => {
    comoPainel();
    expect(await temRegistrosNoPortal(A, 'esic')).toBe(true);
    expect(await temRegistrosNoPortal(B, 'ouvidoria')).toBe(true);
    expect(await temRegistrosNoPortal(B, 'esic')).toBe(false);
  });
});
