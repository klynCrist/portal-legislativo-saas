'use client';

import { useActionState } from 'react';
import { AreaDeTexto, Aviso, Botao, Campo, GrupoDeOpcoes } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { salvarComissao } from './acoes';

export interface ComissaoDoFormulario {
  id: string;
  nome: string;
  descricao: string;
  /** "sim" (ativa) ou "nao". */
  ativa: string;
  ordem: string;
}

interface FormularioComissaoProps {
  comissao?: ComissaoDoFormulario;
  /** Ex.: "Comissão criada." depois do redirecionamento. */
  mensagemInicial?: string;
}

const SITUACOES = [
  { valor: 'sim', rotulo: 'Ativa', descricao: 'Aparece na página de comissões do portal.' },
  { valor: 'nao', rotulo: 'Inativa', descricao: 'Sai do portal (comissão temporária encerrada, por exemplo).' },
];

export function FormularioComissao({ comissao, mensagemInicial }: FormularioComissaoProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarComissao, { mensagem: mensagemInicial });
  const valor = (campo: keyof ComissaoDoFormulario) => (estado.valores ? (estado.valores[campo] ?? '') : (comissao?.[campo] ?? ''));
  const erros = estado.erros ?? {};
  const ativa = valor('ativa') || 'sim';

  return (
    <form action={acao} className="mt-6 space-y-6 cartao p-5 sm:p-6">
      {comissao ? <input type="hidden" name="id" value={comissao.id} /> : null}
      {estado.erros ? <Aviso tipo="erro">Não foi possível salvar. Confira os campos marcados.</Aviso> : null}
      {estado.mensagem && !estado.erros ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}

      <Campo
        rotulo="Nome"
        name="nome"
        defaultValue={valor('nome')}
        erro={erros.nome}
        required
        maxLength={120}
        placeholder="Comissão de Constituição, Justiça e Redação"
      />
      <AreaDeTexto
        rotulo="Descrição (opcional)"
        name="descricao"
        rows={3}
        maxLength={1000}
        defaultValue={valor('descricao')}
        erro={erros.descricao}
        ajuda="O que a comissão analisa. Aparece no portal abaixo do nome."
      />
      <Campo
        rotulo="Ordem na lista (opcional)"
        name="ordem"
        inputMode="numeric"
        defaultValue={valor('ordem')}
        erro={erros.ordem}
        maxLength={4}
        ajuda="O menor número aparece primeiro; sem número, ordem alfabética."
      />
      <GrupoDeOpcoes key={ativa} legenda="Situação" name="ativa" opcoes={SITUACOES} valorInicial={ativa} erro={erros.ativa} />

      <Botao pendente={pendente}>{comissao ? 'Salvar alterações' : 'Criar comissão'}</Botao>
    </form>
  );
}
