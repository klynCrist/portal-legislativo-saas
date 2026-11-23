'use client';

import { useActionState } from 'react';
import { Aviso, Botao, Campo, Selecao } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { alterarCargoDoPainel, incluirNaMesaDoPainel } from './acoes';

interface CargoDoFormulario {
  cargo: string;
  mandato: string;
  /** Posição na lista do portal, como texto ("1", "2"...). */
  ordem: string;
}

interface FormularioCargoProps {
  /** Cargo de quem já está na Mesa (alterar). Sem ele, o formulário inclui alguém. */
  membro?: CargoDoFormulario & { id: string; nome: string; observacao?: string };
  /** Para incluir: os vereadores em exercício que ainda não estão na Mesa. */
  vereadores?: { valor: string; rotulo: string }[];
  /** Para incluir: o mandato da composição atual e a próxima posição. */
  sugestao?: CargoDoFormulario;
}

/** Os campos usam a lista de sugestões `cargos-da-mesa`, que a página põe uma vez só. */
export function FormularioCargo({ membro, vereadores = [], sugestao }: FormularioCargoProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(
    membro ? alterarCargoDoPainel : incluirNaMesaDoPainel,
    {},
  );
  const valor = (campo: keyof CargoDoFormulario | 'vereadorId') =>
    estado.valores ? (estado.valores[campo] ?? '') : campo === 'vereadorId' ? '' : ((membro ?? sugestao)?.[campo] ?? '');
  const erros = estado.erros ?? {};
  const prefixo = membro ? `mesa-${membro.id}` : 'mesa-nova';
  const vereadorId = valor('vereadorId');

  return (
    <form action={acao}>
      {membro ? <input type="hidden" name="id" value={membro.id} /> : null}
      <fieldset>
        {/* Na lista, a legenda é o nome: o leitor de tela anuncia de quem é cada campo. */}
        <legend className={membro ? 'font-semibold text-tinta' : 'sr-only'}>
          {membro ? membro.nome : 'Quem entra na Mesa'}
          {membro?.observacao ? <span className="block text-sm font-normal text-amber-900">{membro.observacao}</span> : null}
        </legend>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          {membro ? null : (
            <div className="min-w-0 grow basis-64">
              <Selecao
                key={vereadorId}
                id={`${prefixo}-vereador`}
                rotulo="Vereador"
                name="vereadorId"
                opcoes={[{ valor: '', rotulo: 'Escolha o vereador' }, ...vereadores]}
                defaultValue={vereadorId}
                erro={erros.vereadorId}
                required
              />
            </div>
          )}
          <div className="min-w-0 grow basis-48">
            <Campo
              id={`${prefixo}-cargo`}
              rotulo="Cargo"
              name="cargo"
              list="cargos-da-mesa"
              defaultValue={valor('cargo')}
              erro={erros.cargo}
              required
              maxLength={60}
            />
          </div>
          <div className="min-w-0 grow basis-48">
            <Campo
              id={`${prefixo}-mandato`}
              rotulo="Mandato (opcional)"
              name="mandato"
              defaultValue={valor('mandato')}
              erro={erros.mandato}
              maxLength={60}
              placeholder="Biênio 2025–2026"
            />
          </div>
          <div className="basis-28">
            <Campo
              id={`${prefixo}-ordem`}
              rotulo="Posição"
              name="ordem"
              inputMode="numeric"
              defaultValue={valor('ordem')}
              erro={erros.ordem}
              required
              maxLength={2}
            />
          </div>
          <Botao pendente={pendente} variante={membro ? 'secundario' : 'primario'}>
            {membro ? 'Salvar' : 'Incluir na Mesa'}
          </Botao>
        </div>
      </fieldset>
      {estado.mensagem && !estado.erros ? (
        <div className="mt-3">
          <Aviso tipo="sucesso">{estado.mensagem}</Aviso>
        </div>
      ) : null}
    </form>
  );
}
