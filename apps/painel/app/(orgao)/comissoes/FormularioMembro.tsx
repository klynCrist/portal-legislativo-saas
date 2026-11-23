'use client';

import { useActionState } from 'react';
import { Aviso, Botao, Selecao } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { alterarFuncaoDoPainel, incluirMembroDoPainel } from './acoes';

type Opcao = { valor: string; rotulo: string };

interface FormularioMembroProps {
  comissaoId: string;
  /** Funções na ordem do portal (vêm da página: o formulário não importa o pacote do banco). */
  funcoes: Opcao[];
  /** Quem já é membro (muda a função). Sem ele, o formulário inclui alguém. */
  membro?: { vereadorId: string; nome: string; funcao: string; observacao?: string };
  /** Para incluir: os vereadores em exercício que ainda não são membros. */
  vereadores?: Opcao[];
}

export function FormularioMembro({ comissaoId, funcoes, membro, vereadores = [] }: FormularioMembroProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(
    membro ? alterarFuncaoDoPainel : incluirMembroDoPainel,
    {},
  );
  const erros = estado.erros ?? {};
  const prefixo = membro ? `membro-${membro.vereadorId}` : 'membro-novo';
  const vereadorId = estado.valores?.vereadorId ?? '';
  const funcao = estado.valores?.funcao ?? membro?.funcao ?? 'MEMBRO';

  return (
    <form action={acao}>
      <input type="hidden" name="comissaoId" value={comissaoId} />
      {membro ? <input type="hidden" name="vereadorId" value={membro.vereadorId} /> : null}
      <fieldset>
        {/* Na lista, a legenda é o nome: o leitor de tela anuncia de quem é a função. */}
        <legend className={membro ? 'font-semibold text-tinta' : 'sr-only'}>
          {membro ? membro.nome : 'Quem entra na comissão'}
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
            <Selecao
              key={funcao}
              id={`${prefixo}-funcao`}
              rotulo="Função"
              name="funcao"
              opcoes={funcoes}
              defaultValue={funcao}
              erro={erros.funcao}
            />
          </div>
          <Botao pendente={pendente} variante={membro ? 'secundario' : 'primario'}>
            {membro ? 'Salvar' : 'Incluir na comissão'}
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
