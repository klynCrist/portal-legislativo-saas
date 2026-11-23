'use client';

import type { StatusContrato } from '@portal/db';
import { useActionState } from 'react';
import { Aviso, Botao, Campo, Selecao } from '@/components/super-admin/controles';
import { OPCOES_STATUS } from '@/lib/contrato';
import type { EstadoFormulario } from '@/lib/formulario';
import { alterarStatusContrato, novoConvite } from '../../acoes';

export function FormularioContrato({ orgaoId, statusAtual }: { orgaoId: string; statusAtual: StatusContrato }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(alterarStatusContrato, {});
  return (
    <form action={acao} className="mt-6 flex flex-wrap items-end gap-3 border-t border-linha pt-5">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      {/* A `key` remonta o select com o status salvo (o React 19 não reaplica o defaultValue de um <select>). */}
      <Selecao
        key={statusAtual}
        rotulo="Mudar status"
        name="status"
        opcoes={OPCOES_STATUS}
        defaultValue={statusAtual}
        erro={estado.erros?.status}
        className="min-w-56 grow sm:grow-0"
      />
      <Botao pendente={pendente} variante="secundario">
        Salvar status
      </Botao>
      {estado.mensagem ? (
        <div className="w-full">
          <Aviso tipo="sucesso">{estado.mensagem}</Aviso>
        </div>
      ) : null}
    </form>
  );
}

export function FormularioConvite({ orgaoId }: { orgaoId: string }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(novoConvite, {});
  return (
    <form action={acao} className="mt-8 flex flex-wrap items-end gap-3 border-t border-linha pt-5">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      <Campo
        rotulo="Convidar administrador (e-mail)"
        name="email"
        type="email"
        required
        autoComplete="off"
        placeholder="nome@camara.leg.br"
        defaultValue={estado.valores?.email}
        erro={estado.erros?.email}
        className="min-w-64 flex-1"
      />
      <Botao pendente={pendente} variante="secundario">
        Gerar convite
      </Botao>
      {estado.mensagem ? (
        <div className="w-full">
          <Aviso tipo="sucesso">{estado.mensagem}</Aviso>
        </div>
      ) : null}
    </form>
  );
}
