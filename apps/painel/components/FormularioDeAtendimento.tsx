'use client';

import { useActionState } from 'react';
import { AreaDeTexto, Aviso, Botao } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';

interface FormularioDeAtendimentoProps {
  /** Server Action que recebe o `id` (e o texto, quando há). */
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  id: string;
  /** Resposta, motivo ou justificativa; sem campo, é só o botão (ex.: iniciar a análise). */
  campo?: { name: string; rotulo: string; ajuda: string; linhas: number; maximo: number };
  botao: string;
  variante?: 'primario' | 'secundario';
}

/** Um passo do atendimento. Feito, a action redireciona para a página com o aviso. */
export function FormularioDeAtendimento({ acao, id, campo, botao, variante = 'primario' }: FormularioDeAtendimentoProps) {
  const [estado, executar, pendente] = useActionState<EstadoFormulario, FormData>(acao, {});
  const erros = estado.erros ?? {};

  return (
    <form action={executar} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      {erros.geral ? <Aviso tipo="erro">{erros.geral}</Aviso> : null}
      {campo ? (
        <AreaDeTexto
          id={`${campo.name}-${id}`}
          rotulo={campo.rotulo}
          name={campo.name}
          rows={campo.linhas}
          maxLength={campo.maximo}
          defaultValue={estado.valores?.[campo.name] ?? ''}
          erro={erros[campo.name]}
          ajuda={campo.ajuda}
          required
        />
      ) : null}
      <Botao pendente={pendente} variante={variante}>
        {botao}
      </Botao>
    </form>
  );
}
