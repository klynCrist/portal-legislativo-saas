import type { FaixaDoContrato as DadosDaFaixa } from '@portal/db';
import { Icone } from '@portal/ui';
import { confirmarCiencia } from '@/app/(orgao)/acoes-do-contrato';
import { Botao } from '@/components/ui';
import { dataEHoraDoAviso, diasAte } from '@/lib/suspensao';

/**
 * Faixa da suspensão do contrato no painel (responsável e administradores): até quando
 * tudo funciona e o "Estou ciente" do último aviso, que fica registrado para o contrato.
 */
export function FaixaDoContrato({ faixa, fuso, agora = new Date() }: { faixa: DadosDaFaixa; fuso: string; agora?: Date }) {
  const faltam = diasAte(faixa.bloqueioEm, agora);
  return (
    <section aria-labelledby="titulo-faixa-contrato" className="border-b border-amber-300 bg-amber-50">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
        <Icone nome="alerta" className="mt-0.5 size-5 shrink-0 text-amber-800" />
        <div className="min-w-0 grow basis-[28rem] text-amber-950">
          <h2 id="titulo-faixa-contrato" className="font-semibold">
            Contrato suspenso
          </h2>
          <p className="mt-1">
            O contrato do portal com a WWS está suspenso desde {dataEHoraDoAviso(faixa.suspensoEm, fuso)}. Tudo continua
            funcionando até {dataEHoraDoAviso(faixa.bloqueioEm, fuso)} (faltam {faltam} {faltam === 1 ? 'dia' : 'dias'}).
            Sem regularização até lá, o painel será bloqueado e o portal mostrará uma página de indisponibilidade com os
            contatos oficiais da Câmara. Nenhum dado é apagado.
          </p>
          <p className="mt-1 text-sm">Os avisos formais vão por e-mail ao gestor e ao fiscal do contrato e aos administradores.</p>
        </div>
        {faixa.aviso ? (
          faixa.cienteEm ? (
            <p role="status" className="text-sm font-semibold text-amber-950">
              Ciência registrada em {dataEHoraDoAviso(faixa.cienteEm, fuso)}.
            </p>
          ) : (
            <form action={confirmarCiencia}>
              <input type="hidden" name="avisoId" value={faixa.aviso.id} />
              <Botao variante="secundario">Estou ciente</Botao>
            </form>
          )
        ) : null}
      </div>
    </section>
  );
}
