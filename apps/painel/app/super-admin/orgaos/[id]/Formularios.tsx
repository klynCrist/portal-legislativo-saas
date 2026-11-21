'use client';

import type { StatusContrato } from '@portal/db';
import { useActionState } from 'react';
import { Aviso, Botao, Campo, Selecao } from '@/components/ui';
import { OPCOES_STATUS } from '@/lib/contrato';
import type { EstadoFormulario } from '@/lib/formulario';
import { alterarStatusContrato, novoConvite } from '../../acoes';

export function FormularioContrato({ orgaoId, statusAtual }: { orgaoId: string; statusAtual: StatusContrato }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(alterarStatusContrato, {});
  return (
    <form action={acao} className="mt-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      <div className="min-w-48">
        {/* A `key` remonta o select com o status salvo (o React 19 não reaplica o defaultValue de um <select>). */}
        <Selecao
          key={statusAtual}
          rotulo="Mudar status"
          name="status"
          opcoes={OPCOES_STATUS}
          defaultValue={statusAtual}
          erro={estado.erros?.status}
        />
      </div>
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
    <form action={acao} className="mt-6 flex flex-wrap items-end gap-3 border-t border-gray-200 pt-4">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      <div className="min-w-64 flex-1">
        <Campo
          rotulo="Convidar administrador (e-mail)"
          name="email"
          type="email"
          required
          defaultValue={estado.valores?.email}
          erro={estado.erros?.email}
        />
      </div>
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
