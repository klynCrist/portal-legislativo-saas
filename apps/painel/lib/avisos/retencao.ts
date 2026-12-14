/**
 * Limpeza diária do que não pode ficar para sempre (P10 da revisão de 2026-12-14), na mesma
 * rotina dos avisos: o IP dos protocolos e o registro de acessos depois de 6 meses, e os
 * e-mails gravados em disco (`EMAILS_DIR`, sem SMTP), que levam a chave de consulta, depois de
 * 7 dias. Roda uma vez por dia em cada processo; as funções do banco só apagam o que passou
 * do prazo, então rodar de novo não faz mal.
 */
import { readdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { apagarAcessosAntigos, apagarIpsAntigos, orgaosParaAvisos } from '@portal/db';

export const DIAS_DOS_EMAILS_EM_DISCO = 7;
const DIA = 24 * 60 * 60 * 1000;

export interface ResumoDaLimpeza {
  ips: number;
  acessos: number;
  emails: number;
}

const globais = globalThis as unknown as { __portalUltimaLimpeza?: string };

/** Apaga os .eml da pasta mais antigos que `limite`. Sem a pasta, nada a fazer. */
export async function apagarEmailsEmDisco(pasta: string | undefined, limite: Date): Promise<number> {
  if (!pasta) return 0;
  const diretorio = path.resolve(pasta);
  let nomes: string[];
  try {
    nomes = await readdir(diretorio);
  } catch {
    return 0;
  }
  let apagados = 0;
  for (const nome of nomes) {
    if (!nome.endsWith('.eml')) continue;
    const arquivo = path.join(diretorio, nome);
    const { mtime, isFile } = await stat(arquivo).then(
      (info) => ({ mtime: info.mtime, isFile: info.isFile() }),
      () => ({ mtime: null, isFile: false }),
    );
    if (!isFile || !mtime || mtime >= limite) continue;
    await unlink(arquivo).then(
      () => {
        apagados += 1;
      },
      () => undefined,
    );
  }
  return apagados;
}

/** A limpeza do dia; `null` se este processo já limpou hoje (dia em UTC). */
export async function limparDadosVencidos(
  agora = new Date(),
  ambiente: NodeJS.ProcessEnv = process.env,
): Promise<ResumoDaLimpeza | null> {
  const dia = agora.toISOString().slice(0, 10);
  if (globais.__portalUltimaLimpeza === dia) return null;

  const resumo: ResumoDaLimpeza = { ips: 0, acessos: 0, emails: 0 };
  for (const { id } of await orgaosParaAvisos()) {
    try {
      resumo.ips += await apagarIpsAntigos(id, agora);
    } catch (erro) {
      console.error(`[limpeza] IP dos protocolos do órgão ${id}:`, erro);
    }
  }
  resumo.acessos = await apagarAcessosAntigos();
  resumo.emails = await apagarEmailsEmDisco(ambiente.EMAILS_DIR, new Date(agora.getTime() - DIAS_DOS_EMAILS_EM_DISCO * DIA));
  globais.__portalUltimaLimpeza = dia;
  return resumo;
}

/** Para os testes: esquece que já limpou hoje. */
export function esquecerLimpezaDoDia(): void {
  globais.__portalUltimaLimpeza = undefined;
}
