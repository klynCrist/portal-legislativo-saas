'use client';

import { useActionState } from 'react';
import { Aviso, Botao, Campo } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { salvarTipoDoPainel } from './acoes';

/** Novo tipo (sem `tipo`) ou renomear um existente. */
export function FormularioTipo({ tipo }: { tipo?: { id: string; nome: string } }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarTipoDoPainel, {});
  const campoId = tipo ? `nome-${tipo.id}` : 'nome-novo';

  return (
    <form action={acao} className="flex flex-wrap items-end gap-3">
      {tipo ? <input type="hidden" name="id" value={tipo.id} /> : null}
      <div className="min-w-48 grow">
        <Campo
          id={campoId}
          rotulo={tipo ? `Nome do tipo “${tipo.nome}”` : 'Nome do novo tipo'}
          name="nome"
          defaultValue={estado.valores?.nome ?? tipo?.nome ?? ''}
          erro={estado.erros?.nome}
          maxLength={60}
          required
          placeholder={tipo ? undefined : 'Lei Ordinária'}
        />
      </div>
      <Botao pendente={pendente} variante={tipo ? 'secundario' : 'primario'}>
        {tipo ? 'Renomear' : 'Criar tipo'}
      </Botao>
      {estado.mensagem && !estado.erros ? (
        <div className="basis-full">
          <Aviso tipo="sucesso">{estado.mensagem}</Aviso>
        </div>
      ) : null}
    </form>
  );
}
