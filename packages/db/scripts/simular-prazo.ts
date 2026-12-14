/**
 * Só no desenvolvimento: faz de conta que a suspensão de um contrato (Fase 7a) começou há
 * N dias, para ver a faixa, os lembretes e o bloqueio sem esperar.
 *
 *   npm run contrato:simular -- --orgao camara-teste --dias 25
 *
 * O contrato precisa estar suspenso (Super Admin > órgão > Contrato). Com 30 dias ou mais
 * (ou o prazo prorrogado), o prazo vence e o painel e a vitrine ficam bloqueados na hora; o
 * aviso que faltar sai na próxima rodada dos avisos do painel (`ENVIAR_AVISOS=sim`). Mexe
 * só nas duas datas do contrato e não entra no histórico: nunca rode fora do banco local.
 */
import { parseArgs } from 'node:util';
import { DIAS_ATE_O_BLOQUEIO, obterPrismaPlataforma } from '../src';

const UM_DIA = 24 * 60 * 60 * 1000;

function sair(mensagem: string): never {
  console.error(mensagem);
  process.exit(1);
}

const { values } = parseArgs({ options: { orgao: { type: 'string' }, dias: { type: 'string' } } });
const dias = Number(values.dias);
if (!values.orgao || !Number.isInteger(dias) || dias < 0) {
  sair(`Uso: npm run contrato:simular -- --orgao <slug> --dias <0 a ${DIAS_ATE_O_BLOQUEIO}>`);
}
const url = process.env.DATABASE_URL_PLATAFORMA ?? '';
if (process.env.NODE_ENV === 'production' || !/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  sair('Só no banco local de desenvolvimento (DATABASE_URL_PLATAFORMA em localhost).');
}

const plataforma = obterPrismaPlataforma();
try {
  const orgao = await plataforma.organization.findUnique({ where: { slug: values.orgao }, select: { id: true, name: true } });
  if (!orgao) sair(`Órgão não encontrado: ${values.orgao}`);

  const contrato = await plataforma.contrato.findFirst({
    where: { orgaoId: orgao.id },
    orderBy: { criadoEm: 'desc' },
    select: { id: true, status: true, suspensoEm: true, bloqueioEm: true },
  });
  if (contrato?.status !== 'SUSPENSO' || !contrato.suspensoEm || !contrato.bloqueioEm) {
    sair(`O contrato de ${orgao.name} precisa estar suspenso (Super Admin > órgão > Contrato).`);
  }

  // O prazo atual (30 dias ou o prorrogado) continua o mesmo; só o começo anda para trás.
  const prazo = contrato.bloqueioEm.getTime() - contrato.suspensoEm.getTime();
  const suspensoEm = new Date(Date.now() - dias * UM_DIA);
  const bloqueioEm = new Date(suspensoEm.getTime() + prazo);
  await plataforma.contrato.update({ where: { id: contrato.id }, data: { suspensoEm, bloqueioEm } });

  const restantes = Math.ceil((bloqueioEm.getTime() - Date.now()) / UM_DIA);
  console.log(
    restantes > 0
      ? `${orgao.name}: suspenso há ${dias} dias; o bloqueio fica em ${bloqueioEm.toLocaleString('pt-BR')} (faltam ${restantes}).`
      : `${orgao.name}: suspenso há ${dias} dias; o prazo venceu e o painel e a vitrine já estão bloqueados.`,
  );
} finally {
  await plataforma.$disconnect();
}
