/**
 * Liga o envio dos avisos no processo do painel: uma rodada por minuto, sem duas ao
 * mesmo tempo. Com mais de um painel no ar, a reserva no banco (`SKIP LOCKED`) evita
 * e-mail repetido. O `globalThis` segura um agendamento só no hot reload.
 */
import { processarAvisos } from './trabalhador';

const INTERVALO_MS = 60_000;

const globais = globalThis as unknown as { __portalAvisos?: ReturnType<typeof setInterval> };

export function iniciarAvisos(): void {
  if (globais.__portalAvisos) return;
  let rodando = false;
  const rodar = async () => {
    if (rodando) return;
    rodando = true;
    try {
      const resumo = await processarAvisos();
      if (resumo.enviados || resumo.falhas || resumo.descartados || resumo.alertas || resumo.lembretes || resumo.bloqueios) {
        console.info(
          `[avisos] ${resumo.enviados} enviado(s), ${resumo.falhas} falha(s), ${resumo.descartados} descartado(s), ${resumo.alertas} alerta(s) de prazo, ${resumo.lembretes} lembrete(s) e ${resumo.bloqueios} bloqueio(s) de contrato`,
        );
      }
    } catch (erro) {
      console.error('[avisos]', erro);
    } finally {
      rodando = false;
    }
  };
  globais.__portalAvisos = setInterval(rodar, INTERVALO_MS);
  globais.__portalAvisos.unref?.();
  // A primeira rodada sai logo depois da partida, sem segurar o servidor.
  setTimeout(rodar, 5_000).unref?.();
}
