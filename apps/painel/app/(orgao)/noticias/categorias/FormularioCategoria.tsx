'use client';

import { useActionState } from 'react';
import { Aviso, Botao, Campo } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { salvarCategoriaDoPainel } from './acoes';

/** Nova categoria (sem `categoria`) ou renomear uma existente. */
export function FormularioCategoria({ categoria }: { categoria?: { id: string; nome: string } }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarCategoriaDoPainel, {});
  const campoId = categoria ? `nome-${categoria.id}` : 'nome-nova';

  return (
    <form action={acao} className="flex flex-wrap items-end gap-3">
      {categoria ? <input type="hidden" name="id" value={categoria.id} /> : null}
      <div className="min-w-48 grow">
        <Campo
          id={campoId}
          rotulo={categoria ? `Nome da categoria “${categoria.nome}”` : 'Nome da nova categoria'}
          name="nome"
          defaultValue={estado.valores?.nome ?? categoria?.nome ?? ''}
          erro={estado.erros?.nome}
          maxLength={60}
          required
        />
      </div>
      <Botao pendente={pendente} variante={categoria ? 'secundario' : 'primario'}>
        {categoria ? 'Renomear' : 'Criar categoria'}
      </Botao>
      {estado.mensagem && !estado.erros ? (
        <div className="basis-full">
          <Aviso tipo="sucesso">{estado.mensagem}</Aviso>
        </div>
      ) : null}
    </form>
  );
}
