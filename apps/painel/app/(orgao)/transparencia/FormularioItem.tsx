'use client';

import { useActionState } from 'react';
import { CampoDoPdf } from '@/components/CampoDoPdf';
import { AreaDeTexto, Aviso, Botao, Campo, GrupoDeOpcoes, Selecao } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { OPCOES_DE_PUBLICACAO } from '@/lib/publicacao';
import { salvarItem } from './acoes';

export interface ItemDoFormulario {
  id: string;
  categoria: string;
  titulo: string;
  descricao: string;
  url: string;
  arquivoId: string;
  arquivoChave: string;
  arquivoNome: string;
  referencia: string;
  /** "AAAA-MM-DD". */
  data: string;
  ordem: string;
  /** "rascunho" ou "publicado". */
  publicado: string;
}

interface FormularioItemProps {
  item?: ItemDoFormulario;
  /** Seções da página de transparência, na ordem do portal. */
  secoes: { valor: string; rotulo: string }[];
  /** Seção já escolhida ao criar (vindo do filtro da lista). */
  secaoInicial?: string;
  mensagemInicial?: string;
}

export function FormularioItem({ item, secoes, secaoInicial, mensagemInicial }: FormularioItemProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarItem, { mensagem: mensagemInicial });
  const valor = (campo: keyof ItemDoFormulario) => (estado.valores ? (estado.valores[campo] ?? '') : (item?.[campo] ?? ''));
  const erros = estado.erros ?? {};
  const categoria = valor('categoria') || secaoInicial || '';
  const publicado = valor('publicado') || 'rascunho';

  return (
    <form action={acao} className="mt-6 space-y-6 rounded-md border border-gray-300 bg-white p-6">
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      {estado.erros ? <Aviso tipo="erro">Não foi possível salvar. Confira os campos marcados.</Aviso> : null}
      {estado.mensagem && !estado.erros ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}

      {/* `key`: o React redefine o formulário depois de salvar, e o <select> só volta ao valor certo remontando. */}
      <Selecao
        key={categoria}
        rotulo="Seção"
        name="categoria"
        defaultValue={categoria}
        erro={erros.categoria}
        required
        opcoes={[{ valor: '', rotulo: 'Escolha a seção' }, ...secoes]}
        ajuda="Onde o item aparece na página de transparência do portal."
      />
      <Campo
        rotulo="Título"
        name="titulo"
        defaultValue={valor('titulo')}
        erro={erros.titulo}
        required
        maxLength={200}
        placeholder="Relatório de Gestão Fiscal"
      />
      <div className="flex flex-wrap gap-6">
        <div className="min-w-0 grow basis-64">
          <Campo
            rotulo="Referência (opcional)"
            name="referencia"
            defaultValue={valor('referencia')}
            erro={erros.referencia}
            maxLength={100}
            placeholder="2º quadrimestre de 2026"
            ajuda="O período a que o item se refere. Aparece junto do título."
          />
        </div>
        <div className="min-w-0 grow basis-48">
          <Campo
            type="date"
            rotulo="Data de publicação (opcional)"
            name="data"
            defaultValue={valor('data')}
            erro={erros.data}
          />
        </div>
      </div>
      <AreaDeTexto
        rotulo="Descrição (opcional)"
        name="descricao"
        rows={3}
        maxLength={1000}
        defaultValue={valor('descricao')}
        erro={erros.descricao}
      />

      <fieldset className="space-y-4 rounded-md border border-gray-300 p-4">
        <legend className="px-1 text-sm font-medium text-gray-900">Arquivo ou link</legend>
        <p className="text-sm text-gray-700">Envie o PDF ou informe o endereço de outro sistema (portal contábil, folha, licitações).</p>
        <CampoDoPdf
          arquivoId={valor('arquivoId')}
          arquivoChave={valor('arquivoChave')}
          arquivoNome={valor('arquivoNome')}
          erro={erros.arquivo}
          rotulo="Enviar o PDF"
          ajuda="PDF de até 20 MB. No portal, o link mostra o formato e o tamanho."
        />
        <Campo
          type="url"
          rotulo="Ou o endereço do link"
          name="url"
          defaultValue={valor('url')}
          erro={erros.url}
          maxLength={1000}
          placeholder="https://"
          ajuda="Com PDF enviado, o endereço é ignorado."
        />
      </fieldset>

      <Campo
        rotulo="Ordem na seção (opcional)"
        name="ordem"
        inputMode="numeric"
        defaultValue={valor('ordem')}
        erro={erros.ordem}
        maxLength={4}
        ajuda="Número menor aparece primeiro. Com o mesmo número (ou em branco), os mais novos vêm primeiro."
      />
      <GrupoDeOpcoes
        key={publicado}
        legenda="Situação"
        name="publicado"
        opcoes={OPCOES_DE_PUBLICACAO}
        valorInicial={publicado}
        erro={erros.publicado}
      />

      <Botao pendente={pendente}>{item ? 'Salvar alterações' : 'Criar item'}</Botao>
    </form>
  );
}
