import type { AvisoDoContratoNoSuperAdmin } from '@portal/db';
import { ROTULOS_DOS_AVISOS } from '@/lib/contrato';
import { dataEHoraDoAviso } from '@/lib/suspensao';

function entregaDoAviso(aviso: AvisoDoContratoNoSuperAdmin, fuso: string): { texto: string; classe: string } {
  if (aviso.destinatarios.length === 0) return { texto: 'Sem destinatários: cadastre o gestor e o fiscal do contrato.', classe: 'text-red-800' };
  const entrega = aviso.entrega;
  if (!entrega) return { texto: 'Fora da fila de e-mail.', classe: 'text-red-800' };
  if (entrega.enviadoEm) return { texto: `E-mail enviado em ${dataEHoraDoAviso(entrega.enviadoEm, fuso)}.`, classe: 'text-green-800' };
  if (entrega.descartadoEm) return { texto: `E-mail não enviado: ${entrega.erro ?? 'descartado'}.`, classe: 'text-red-800' };
  if (entrega.erro) return { texto: `Tentando de novo (${entrega.tentativas} tentativa(s)): ${entrega.erro}`, classe: 'text-amber-900' };
  return { texto: 'Na fila de e-mail.', classe: 'text-tinta-suave' };
}

/**
 * Os avisos do contrato, do mais recente ao mais antigo: o que foi enviado, a quem, a
 * situação da entrega e quem deu ciência no painel. Ninguém altera nem apaga.
 */
export function AvisosDoContrato({ avisos, fuso }: { avisos: AvisoDoContratoNoSuperAdmin[]; fuso: string }) {
  if (avisos.length === 0) return <p className="text-sm text-tinta-suave">Nenhum aviso de contrato enviado.</p>;
  return (
    <ol className="divide-y divide-linha border-y border-linha">
      {avisos.map((aviso) => {
        const entrega = entregaDoAviso(aviso, fuso);
        return (
          <li key={aviso.id} className="py-3.5 text-sm">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold text-tinta">{ROTULOS_DOS_AVISOS[aviso.tipo]}</span>
              <span className="text-tinta-suave">
                {dataEHoraDoAviso(aviso.criadoEm, fuso)} · dia {aviso.dia} · {aviso.autorNome}
              </span>
            </p>
            <p className="mt-1 text-tinta">{aviso.assunto}</p>
            {aviso.destinatarios.length > 0 ? (
              <p className="mt-1 break-all text-tinta-suave">Para: {aviso.destinatarios.join(', ')}</p>
            ) : null}
            <p className={`mt-1 ${entrega.classe}`}>{entrega.texto}</p>
            {aviso.ciencias.length > 0 ? (
              <ul className="mt-1 text-tinta-suave">
                {aviso.ciencias.map((ciencia) => (
                  <li key={`${aviso.id}-${ciencia.usuarioEmail}`}>
                    Ciente: {ciencia.usuarioNome} ({ciencia.usuarioEmail}), {dataEHoraDoAviso(ciencia.criadoEm, fuso)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-tinta-fraca">Ninguém deu ciência no painel ainda.</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
