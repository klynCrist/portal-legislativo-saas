/**
 * Aplicação do contrato (Fase 7a): as mudanças que o Super Admin faz (situação,
 * prorrogação) e o trabalho do prazo (lembretes a cada 10 dias e o bloqueio no fim),
 * que roda junto com o envio dos avisos. Monta o texto e os destinatários de cada aviso
 * e grava tudo numa transação (`aplicarMudancaDoContrato`).
 *
 * Usa o cliente da plataforma (ignora o RLS): é código da equipe WWS, como o Super Admin.
 */
import {
  AUTOR_DO_PRAZO,
  type AutorDaAlteracao,
  type AvisoNovoDoContrato,
  aplicarMudancaDoContrato,
  contratoAtual,
  contratosSuspensos,
  type DadosDaMudancaDoContrato,
  destinatariosDoContrato,
  obterPrismaPlataforma,
  type ResultadoDaMudancaDoContrato,
  type StatusContrato,
} from '@portal/db';
import { fusoDaUf, instanteNoFuso } from '@portal/ui';
import { type AvisoDaRegra, avisoDevido, chaveDoAviso, dataEHoraDoAviso, prorrogacao, textoDoAviso, transicaoDoStatus } from '../suspensao';

/** O que o aviso precisa do contrato: a situação de antes, a suspensão e os contatos. */
interface ContratoParaAviso {
  status: StatusContrato;
  suspensoEm: Date | null;
  gestorEmail: string | null;
  fiscalEmail: string | null;
}

interface MudancaDaRegra {
  dados: DadosDaMudancaDoContrato;
  aviso: AvisoDaRegra | null;
  auditoria?: { acao: string; resumo: string };
}

interface OrgaoDoContrato {
  nomeOficial: string;
  fuso: string;
}

async function dadosDoOrgao(orgaoId: string): Promise<OrgaoDoContrato | null> {
  const config = await obterPrismaPlataforma().orgaoConfig.findUnique({ where: { orgaoId }, select: { nomeOficial: true, uf: true } });
  return config ? { nomeOficial: config.nomeOficial, fuso: fusoDaUf(config.uf) } : null;
}

async function gravar(
  orgaoId: string,
  autor: AutorDaAlteracao,
  contrato: ContratoParaAviso,
  orgao: OrgaoDoContrato,
  mudanca: MudancaDaRegra,
  agora: Date,
  chaveUnica: string | null = null,
): Promise<ResultadoDaMudancaDoContrato> {
  const plataforma = obterPrismaPlataforma();
  let aviso: AvisoNovoDoContrato | undefined;
  if (mudanca.aviso) {
    const texto = textoDoAviso(mudanca.aviso.tipo, {
      orgao: orgao.nomeOficial,
      suspensoEm: mudanca.dados.suspensoEm !== undefined ? mudanca.dados.suspensoEm : contrato.suspensoEm,
      bloqueioEm: mudanca.aviso.bloqueioEm,
      dia: mudanca.aviso.dia,
      agora,
      fuso: orgao.fuso,
      estavaBloqueado: contrato.status === 'BLOQUEADO',
    });
    aviso = {
      ...mudanca.aviso,
      ...texto,
      destinatarios: await destinatariosDoContrato(plataforma, orgaoId, contrato),
      autorNome: autor.nome,
      chaveUnica,
    };
  }
  return aplicarMudancaDoContrato(plataforma, orgaoId, autor, { dados: mudanca.dados, aviso, auditoria: mudanca.auditoria }, agora);
}

export type ResultadoDoContrato = { ok: true; mensagem: string } | { ok: false; erro: string };

async function carregar(orgaoId: string) {
  const [contrato, orgao] = await Promise.all([contratoAtual(obterPrismaPlataforma(), orgaoId), dadosDoOrgao(orgaoId)]);
  return contrato && orgao ? { contrato, orgao } : null;
}

/** O Super Admin escolheu outra situação (suspender, reativar, encerrar...). */
export async function mudarStatusDoContrato(
  orgaoId: string,
  autor: AutorDaAlteracao,
  novo: StatusContrato,
  agora = new Date(),
): Promise<ResultadoDoContrato> {
  const carregado = await carregar(orgaoId);
  if (!carregado) return { ok: false, erro: 'Órgão sem contrato.' };
  const { contrato, orgao } = carregado;
  const transicao = transicaoDoStatus(contrato, novo, agora, orgao.fuso);
  if (!transicao.ok) return transicao;

  if ((await gravar(orgaoId, autor, contrato, orgao, transicao, agora)) === 'nao-encontrado') {
    return { ok: false, erro: 'Órgão sem contrato.' };
  }
  if (transicao.aviso?.tipo === 'SUSPENSAO' && transicao.aviso.bloqueioEm) {
    return {
      ok: true,
      mensagem: `Contrato suspenso. O aviso foi para a fila de e-mail; sem regularização, o bloqueio será em ${dataEHoraDoAviso(transicao.aviso.bloqueioEm, orgao.fuso)}.`,
    };
  }
  if (transicao.aviso?.tipo === 'REATIVACAO') return { ok: true, mensagem: 'Contrato reativado. O aviso foi para a fila de e-mail.' };
  return { ok: true, mensagem: 'Situação do contrato atualizada.' };
}

/** Novo prazo para o bloqueio. `dia` vem do campo ("AAAA-MM-DD"): o bloqueio passa a valer à meia-noite dele, no fuso do órgão. */
export async function prorrogarBloqueioDoContrato(
  orgaoId: string,
  autor: AutorDaAlteracao,
  dia: string,
  agora = new Date(),
): Promise<ResultadoDoContrato> {
  const carregado = await carregar(orgaoId);
  if (!carregado) return { ok: false, erro: 'Órgão sem contrato.' };
  const { contrato, orgao } = carregado;
  const novoBloqueio = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? instanteNoFuso(`${dia}T00:00`, orgao.fuso) : null;
  if (!novoBloqueio) return { ok: false, erro: 'Escolha a nova data do bloqueio.' };
  const transicao = prorrogacao(contrato, novoBloqueio, agora, orgao.fuso);
  if (!transicao.ok) return transicao;
  await gravar(orgaoId, autor, contrato, orgao, transicao, agora);
  return { ok: true, mensagem: `Bloqueio prorrogado para ${dataEHoraDoAviso(novoBloqueio, orgao.fuso)}. O aviso foi para a fila de e-mail.` };
}

export interface ResumoDosContratos {
  lembretes: number;
  bloqueios: number;
}

/**
 * Trabalho do prazo, a cada rodada dos avisos: para cada contrato suspenso, grava o
 * lembrete do dia ou, vencido o prazo, bloqueia. Dois painéis no ar não repetem (a chave
 * do aviso é única). Erro num órgão não impede os outros.
 */
export async function processarContratos(agora = new Date()): Promise<ResumoDosContratos> {
  const resumo: ResumoDosContratos = { lembretes: 0, bloqueios: 0 };
  for (const suspenso of await contratosSuspensos(obterPrismaPlataforma())) {
    try {
      const devido = avisoDevido(suspenso, suspenso.avisos, agora);
      if (!devido) continue;
      const orgao = await dadosDoOrgao(suspenso.orgaoId);
      if (!orgao) continue;
      const bloqueio = devido.tipo === 'BLOQUEIO';
      const mudanca: MudancaDaRegra = bloqueio
        ? {
            dados: { status: 'BLOQUEADO' },
            aviso: devido,
            auditoria: { acao: 'contrato.bloqueado', resumo: 'O contrato foi bloqueado no fim do prazo da suspensão' },
          }
        : { dados: {}, aviso: devido };
      const contrato: ContratoParaAviso = { ...suspenso, status: 'SUSPENSO' };
      const resultado = await gravar(suspenso.orgaoId, AUTOR_DO_PRAZO, contrato, orgao, mudanca, agora, chaveDoAviso(suspenso.id, suspenso.suspensoEm, devido));
      if (resultado === 'feita') resumo[bloqueio ? 'bloqueios' : 'lembretes'] += 1;
    } catch (erro) {
      console.error(`[contratos] órgão ${suspenso.orgaoId}:`, erro);
    }
  }
  return resumo;
}
