/**
 * Regras da suspensão do contrato (Fase 7a) e o texto dos avisos formais. Funções puras:
 * quem grava é o Super Admin (`acoes.ts`) e o trabalho do prazo (`avisos/contratos.ts`).
 *
 * Suspenso, tudo funciona por 30 dias; avisos no dia da suspensão e a cada 10 dias; no
 * fim do prazo, o órgão é bloqueado sozinho (decisão do usuário). Prorrogar dá novo prazo
 * (também a um órgão já bloqueado); reativar devolve tudo na hora.
 */
import type { DadosDaMudancaDoContrato, StatusContrato, TipoAvisoContrato } from '@portal/db';

export const DIAS_ATE_O_BLOQUEIO = 30;
export const DIAS_ENTRE_LEMBRETES = 10;
const DIA = 86_400_000;

export interface ContratoDaRegra {
  id?: string;
  status: StatusContrato;
  suspensoEm: Date | null;
  bloqueioEm: Date | null;
}

export interface AvisoDaRegra {
  tipo: TipoAvisoContrato;
  dia: number;
  bloqueioEm: Date | null;
}

export type Transicao =
  | { ok: true; dados: DadosDaMudancaDoContrato; aviso: AvisoDaRegra | null; auditoria: { acao: string; resumo: string } }
  | { ok: false; erro: string };

/** Dias inteiros desde o início da suspensão (o dia da suspensão é o dia 0). */
export function diasDesde(inicio: Date, agora: Date): number {
  return Math.max(0, Math.floor((agora.getTime() - inicio.getTime()) / DIA));
}

/** Dias que faltam até o bloqueio, contando a fração como um dia inteiro. */
export function diasAte(fim: Date, agora: Date): number {
  return Math.max(0, Math.ceil((fim.getTime() - agora.getTime()) / DIA));
}

/** "08/01/2027, às 15:47", no fuso do órgão. */
export function dataEHoraDoAviso(instante: Date, fuso: string): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instante);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? '';
  return `${parte('day')}/${parte('month')}/${parte('year')}, às ${parte('hour')}:${parte('minute')}`;
}

function soData(instante: Date, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', year: 'numeric' }).format(instante);
}

const erro = (mensagem: string): Transicao => ({ ok: false, erro: mensagem });

/** O que muda quando o Super Admin escolhe outra situação para o contrato. */
export function transicaoDoStatus(atual: ContratoDaRegra, novo: StatusContrato, agora: Date, fuso: string): Transicao {
  if (novo === atual.status) return erro('O contrato já está nessa situação.');
  const suspensoOuBloqueado = atual.status === 'SUSPENSO' || atual.status === 'BLOQUEADO';

  switch (novo) {
    case 'SUSPENSO': {
      if (atual.status === 'BLOQUEADO') return erro('Para dar mais prazo a um órgão bloqueado, use “Prorrogar o bloqueio”.');
      if (atual.status === 'ENCERRADO') return erro('Contrato encerrado não pode ser suspenso. Reative antes.');
      const bloqueioEm = new Date(agora.getTime() + DIAS_ATE_O_BLOQUEIO * DIA);
      return {
        ok: true,
        dados: { status: 'SUSPENSO', suspensoEm: agora, bloqueioEm },
        aviso: { tipo: 'SUSPENSAO', dia: 0, bloqueioEm },
        auditoria: { acao: 'contrato.suspenso', resumo: `Equipe WWS suspendeu o contrato (bloqueio em ${soData(bloqueioEm, fuso)})` },
      };
    }
    case 'ATIVO':
      if (suspensoOuBloqueado) {
        return {
          ok: true,
          dados: { status: 'ATIVO', suspensoEm: null, bloqueioEm: null },
          aviso: { tipo: 'REATIVACAO', dia: atual.suspensoEm ? diasDesde(atual.suspensoEm, agora) : 0, bloqueioEm: null },
          auditoria: { acao: 'contrato.reativado', resumo: 'Equipe WWS reativou o contrato' },
        };
      }
      return { ok: true, dados: { status: 'ATIVO' }, aviso: null, auditoria: { acao: 'contrato.status_alterado', resumo: 'Equipe WWS mudou o contrato para Ativo' } };
    case 'BLOQUEADO':
      return erro('O bloqueio acontece sozinho no fim do prazo da suspensão.');
    case 'ENCERRADO':
      return { ok: true, dados: { status: 'ENCERRADO' }, aviso: null, auditoria: { acao: 'contrato.encerrado', resumo: 'Equipe WWS encerrou o contrato' } };
    case 'IMPLANTACAO':
      if (suspensoOuBloqueado) return erro('Reative o contrato antes de voltar para a implantação.');
      return {
        ok: true,
        dados: { status: 'IMPLANTACAO' },
        aviso: null,
        auditoria: { acao: 'contrato.status_alterado', resumo: 'Equipe WWS mudou o contrato para Em implantação' },
      };
  }
}

/** Novo prazo para o bloqueio (numa negociação). Num órgão já bloqueado, devolve o acesso até a nova data. */
export function prorrogacao(atual: ContratoDaRegra, novoBloqueio: Date, agora: Date, fuso: string): Transicao {
  if (atual.status !== 'SUSPENSO' && atual.status !== 'BLOQUEADO') {
    return erro('Só dá para prorrogar o bloqueio de um contrato suspenso ou bloqueado.');
  }
  if (novoBloqueio <= agora) return erro('Escolha uma data futura.');
  if (atual.status === 'SUSPENSO' && atual.bloqueioEm && novoBloqueio <= atual.bloqueioEm) {
    return erro('A nova data precisa ser depois do bloqueio que já estava previsto.');
  }
  return {
    ok: true,
    dados: { status: 'SUSPENSO', bloqueioEm: novoBloqueio, ...(atual.suspensoEm ? {} : { suspensoEm: agora }) },
    aviso: { tipo: 'PRORROGACAO', dia: atual.suspensoEm ? diasDesde(atual.suspensoEm, agora) : 0, bloqueioEm: novoBloqueio },
    auditoria: { acao: 'contrato.prorrogado', resumo: `Equipe WWS prorrogou o bloqueio para ${soData(novoBloqueio, fuso)}` },
  };
}

export interface AvisoJaGravado {
  tipo: TipoAvisoContrato;
  dia: number;
  bloqueioEm: Date | null;
}

/**
 * O aviso que o trabalho do prazo deve gravar agora, ou nenhum. No fim do prazo, o
 * bloqueio (um por prazo: prorrogado depois de bloqueado, bloqueia de novo na nova data).
 * Antes, o lembrete mais recente dos dias 10, 20, 30...: se o painel ficou parado, não
 * manda os atrasados, e um aviso de prorrogação conta como lembrete daquele dia.
 */
export function avisoDevido(contrato: { suspensoEm: Date; bloqueioEm: Date }, gravados: AvisoJaGravado[], agora: Date): AvisoDaRegra | null {
  const dia = diasDesde(contrato.suspensoEm, agora);
  if (agora >= contrato.bloqueioEm) {
    const bloqueado = gravados.some((aviso) => aviso.tipo === 'BLOQUEIO' && aviso.bloqueioEm?.getTime() === contrato.bloqueioEm.getTime());
    return bloqueado ? null : { tipo: 'BLOQUEIO', dia, bloqueioEm: contrato.bloqueioEm };
  }
  const diaDoLembrete = Math.floor(dia / DIAS_ENTRE_LEMBRETES) * DIAS_ENTRE_LEMBRETES;
  if (diaDoLembrete < DIAS_ENTRE_LEMBRETES) return null;
  const avisado = gravados.some((aviso) => aviso.tipo !== 'BLOQUEIO' && aviso.dia >= diaDoLembrete);
  return avisado ? null : { tipo: 'LEMBRETE', dia: diaDoLembrete, bloqueioEm: contrato.bloqueioEm };
}

/** Chave que impede dois painéis de gravarem o mesmo lembrete ou o mesmo bloqueio. */
export function chaveDoAviso(contratoId: string, suspensoEm: Date, aviso: AvisoDaRegra): string | null {
  if (aviso.tipo === 'LEMBRETE') return `${contratoId}:${suspensoEm.toISOString()}:lembrete:${aviso.dia}`;
  if (aviso.tipo === 'BLOQUEIO' && aviso.bloqueioEm) return `${contratoId}:${suspensoEm.toISOString()}:bloqueio:${aviso.bloqueioEm.toISOString()}`;
  return null;
}

// --- Texto dos avisos ----------------------------------------------------------------

export interface DadosDoTextoDoAviso {
  orgao: string;
  suspensoEm: Date | null;
  bloqueioEm: Date | null;
  dia: number;
  agora: Date;
  fuso: string;
  /** Na prorrogação: o órgão estava bloqueado e volta a funcionar até a nova data. */
  estavaBloqueado?: boolean;
}

const RODAPE = [
  'Nenhum dado é apagado na suspensão nem no bloqueio: a reativação do contrato devolve tudo na hora.',
  '',
  'Atenciosamente,',
  'Equipe WWS',
  '',
  'Você recebe este aviso como gestor ou fiscal do contrato ou como responsável ou administrador do portal.',
];

/** Assunto e texto do aviso, gravados como saem (respaldo do contrato). */
export function textoDoAviso(tipo: TipoAvisoContrato, dados: DadosDoTextoDoAviso): { assunto: string; texto: string } {
  const { orgao, fuso, agora } = dados;
  const suspensao = dados.suspensoEm ? soData(dados.suspensoEm, fuso) : null;
  const bloqueio = dados.bloqueioEm ? dataEHoraDoAviso(dados.bloqueioEm, fuso) : null;
  const linhas = (assunto: string, corpo: string[]) => ({ assunto, texto: ['Prezados,', '', ...corpo, '', ...RODAPE].join('\n') });

  switch (tipo) {
    case 'SUSPENSAO':
      return linhas(`Contrato suspenso: ${orgao}`, [
        `Informamos que o contrato do portal da ${orgao} com a WWS foi suspenso em ${suspensao}.`,
        '',
        `O portal, o painel, a Ouvidoria e o e-SIC continuam funcionando normalmente até ${bloqueio}. Se a situação não for regularizada até lá, o painel será bloqueado e o portal passará a mostrar uma página de indisponibilidade com os contatos oficiais da Câmara.`,
        '',
        `Novos avisos serão enviados a cada ${DIAS_ENTRE_LEMBRETES} dias, até a regularização ou o bloqueio.`,
      ]);
    case 'LEMBRETE': {
      const faltam = dados.bloqueioEm ? diasAte(dados.bloqueioEm, agora) : 0;
      return linhas(`Contrato suspenso há ${dados.dia} dias: ${orgao}`, [
        `O contrato do portal da ${orgao} com a WWS está suspenso desde ${suspensao}.`,
        '',
        `Faltam ${faltam} ${faltam === 1 ? 'dia' : 'dias'}: se a situação não for regularizada até ${bloqueio}, o painel será bloqueado e o portal passará a mostrar uma página de indisponibilidade com os contatos oficiais da Câmara. Até lá, tudo continua funcionando normalmente.`,
      ]);
    }
    case 'PRORROGACAO':
      return linhas(`Novo prazo para o bloqueio: ${orgao}`, [
        `O prazo do bloqueio do portal da ${orgao} foi prorrogado para ${bloqueio}.`,
        '',
        dados.estavaBloqueado
          ? 'O painel e o portal voltaram a funcionar e seguem assim até essa data. Se a situação não for regularizada até lá, o bloqueio volta.'
          : 'Até essa data, tudo continua funcionando normalmente. Se a situação não for regularizada até lá, o painel será bloqueado e o portal passará a mostrar uma página de indisponibilidade com os contatos oficiais da Câmara.',
      ]);
    case 'BLOQUEIO':
      return linhas(`Portal bloqueado: ${orgao}`, [
        `Conforme os avisos anteriores, o contrato do portal da ${orgao} com a WWS está suspenso desde ${suspensao}, e o prazo terminou em ${bloqueio}.`,
        '',
        'O painel foi bloqueado, e o portal mostra agora uma página de indisponibilidade com os contatos oficiais da Câmara.',
        '',
        'Os dados continuam guardados, inclusive as manifestações da Ouvidoria e os pedidos do e-SIC em aberto, pelos quais a Câmara continua responsável.',
      ]);
    case 'REATIVACAO':
      return linhas(`Contrato reativado: ${orgao}`, [
        `O contrato do portal da ${orgao} com a WWS foi reativado em ${soData(agora, fuso)}.`,
        '',
        'O painel e o portal funcionam normalmente.',
      ]);
  }
}
