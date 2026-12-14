/**
 * Por quanto tempo ficam os registros de acesso (P10 da revisão de 2026-12-14): o IP dos
 * protocolos e o registro de acessos às contas ficam 6 meses (Marco Civil, art. 15) e depois
 * saem (LGPD, art. 6º, III: só o necessário). Quem chama é a rotina diária do painel.
 */
import { obterPrisma } from './cliente';
import { instanteEmUtc } from './fila-de-avisos';
import { comOrgao } from './orgao';

export const MESES_DE_GUARDA = 6;

/**
 * O corte, com um dia de folga: o banco confere os 6 meses com o relógio dele (gatilho
 * `ip_sai_so_depois_do_prazo`) e recusaria o protocolo que estivesse bem no limite.
 */
export function limiteDaGuarda(agora: Date): Date {
  const limite = new Date(agora);
  limite.setUTCMonth(limite.getUTCMonth() - MESES_DE_GUARDA);
  limite.setUTCDate(limite.getUTCDate() - 1);
  return limite;
}

/**
 * Tira o IP dos protocolos do órgão que passaram do prazo. SQL explícito: o `updateMany` do
 * Prisma mexeria na data de atualização, que o cidadão vê na consulta.
 */
export async function apagarIpsAntigos(orgaoId: string, agora = new Date()): Promise<number> {
  const limite = instanteEmUtc(limiteDaGuarda(agora));
  return comOrgao(orgaoId, async (tx) => {
    let total = 0;
    total += await tx.$executeRaw`
      UPDATE manifestacao SET ip = NULL
       WHERE ip IS NOT NULL AND recebida_em < (${limite}::timestamptz AT TIME ZONE 'UTC')`;
    total += await tx.$executeRaw`
      UPDATE pedido_informacao SET ip = NULL
       WHERE ip IS NOT NULL AND recebido_em < (${limite}::timestamptz AT TIME ZONE 'UTC')`;
    total += await tx.$executeRaw`
      UPDATE solicitacao_titular SET ip = NULL
       WHERE ip IS NOT NULL AND recebida_em < (${limite}::timestamptz AT TIME ZONE 'UTC')`;
    return total;
  });
}

/** Apaga do registro de acessos o que passou do prazo (a função do banco só apaga isso). */
export async function apagarAcessosAntigos(): Promise<number> {
  const [linha] = await obterPrisma().$queryRaw<{ apagados: number }[]>`SELECT apagar_acessos_antigos() AS apagados`;
  return linha?.apagados ?? 0;
}
