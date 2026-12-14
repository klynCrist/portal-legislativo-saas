import type { StatusContrato, TipoAvisoContrato } from '@portal/db';

/** Com o contrato suspenso, tudo segue funcionando por este prazo (dias corridos). */
export const DIAS_DE_AVISO = 30;

export const STATUS_CONTRATO: Record<StatusContrato, { rotulo: string; classe: string }> = {
  IMPLANTACAO: { rotulo: 'Em implantação', classe: 'bg-blue-100 text-blue-900' },
  ATIVO: { rotulo: 'Ativo', classe: 'bg-green-100 text-green-900' },
  SUSPENSO: { rotulo: 'Suspenso', classe: 'bg-amber-100 text-amber-900' },
  BLOQUEADO: { rotulo: 'Bloqueado', classe: 'bg-red-100 text-red-900' },
  ENCERRADO: { rotulo: 'Encerrado', classe: 'bg-gray-200 text-gray-900' },
};

export const OPCOES_STATUS = (Object.keys(STATUS_CONTRATO) as StatusContrato[]).map((valor) => ({
  valor,
  rotulo: STATUS_CONTRATO[valor].rotulo,
}));

/** Dia corrente da suspensão (o dia da suspensão é o dia 1). */
export function diaDaSuspensao(suspensoEm: Date, agora: Date = new Date()): number {
  return Math.floor((agora.getTime() - suspensoEm.getTime()) / 86_400_000) + 1;
}

/** Situações que o Super Admin escolhe: o bloqueio vem sozinho no fim do prazo (só aparece quando já é a atual). */
export function opcoesDeStatus(atual: StatusContrato) {
  return OPCOES_STATUS.filter((opcao) => opcao.valor !== 'BLOQUEADO' || atual === 'BLOQUEADO');
}

export const ROTULOS_DOS_AVISOS: Record<TipoAvisoContrato, string> = {
  SUSPENSAO: 'Suspensão',
  LEMBRETE: 'Lembrete',
  PRORROGACAO: 'Prorrogação',
  BLOQUEIO: 'Bloqueio',
  REATIVACAO: 'Reativação',
};
