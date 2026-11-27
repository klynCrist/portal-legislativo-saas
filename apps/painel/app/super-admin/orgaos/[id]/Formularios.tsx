'use client';

import type { ModulosDoOrgao, NomeDoModulo, StatusContrato } from '@portal/db';
import { useActionState } from 'react';
import { Aviso, Botao, Campo, Selecao } from '@/components/super-admin/controles';
import { GrupoDeOpcoes } from '@/components/ui';
import { OPCOES_STATUS } from '@/lib/contrato';
import type { EstadoFormulario } from '@/lib/formulario';
import { alterarModulos, alterarStatusContrato, novoConvite } from '../../acoes';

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

interface FormularioModulosProps {
  orgaoId: string;
  modulos: ModulosDoOrgao;
  rotulos: Record<NomeDoModulo, { legenda: string; link: string }>;
  opcoes: readonly { valor: string; rotulo: string; descricao: string }[];
}

/** Ouvidoria e e-SIC no portal ou em outro sistema. O link só vale no modo externo. */
export function FormularioModulos({ orgaoId, modulos, rotulos, opcoes }: FormularioModulosProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(alterarModulos, {});
  return (
    <form action={acao} className="space-y-6">
      <input type="hidden" name="orgaoId" value={orgaoId} />
      {(['ouvidoria', 'esic'] as const).map((nome) => {
        const modo = estado.valores?.[nome] ?? modulos[nome].modo;
        return (
          <div key={nome} className="space-y-3">
            {/* A `key` com o valor remonta as opções depois de salvar (defaultChecked não é reaplicado). */}
            <GrupoDeOpcoes key={modo} legenda={rotulos[nome].legenda} name={nome} opcoes={opcoes} valorInicial={modo} erro={estado.erros?.[nome]} />
            <Campo
              rotulo={rotulos[nome].link}
              id={`link-${nome}`}
              name={`${nome}Link`}
              type="url"
              inputMode="url"
              autoComplete="off"
              ajuda="Só no modo externo. Endereço completo, com https:// (ex.: o do Fala.BR)."
              defaultValue={estado.valores?.[`${nome}Link`] ?? modulos[nome].link ?? ''}
              erro={estado.erros?.[`${nome}Link`]}
            />
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3 border-t border-linha pt-5">
        <Botao pendente={pendente} variante="secundario">
          Salvar módulos
        </Botao>
      </div>
      {estado.mensagem ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}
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
