'use client';

import { useActionState } from 'react';
import { CampoDoPdf } from '@/components/CampoDoPdf';
import { AreaDeTexto, Aviso, Botao, Campo, GrupoDeOpcoes, Selecao } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { OPCOES_DE_PUBLICACAO } from '@/lib/publicacao';
import { salvarDocumento } from './acoes';

export interface DocumentoDoFormulario {
  id: string;
  tipoId: string;
  numero: string;
  ano: string;
  ementa: string;
  /** "AAAA-MM-DD". */
  data: string;
  autoria: string;
  situacao: string;
  arquivoId: string;
  arquivoChave: string;
  arquivoNome: string;
  arquivoUrl: string;
  /** "rascunho" ou "publicado". */
  publicado: string;
}

interface FormularioDocumentoProps {
  documento?: DocumentoDoFormulario;
  tipos: { id: string; nome: string }[];
  /** Sugestões para o campo "Situação". */
  situacoes: string[];
  /** Ano do novo documento (o atual). */
  anoInicial?: string;
  mensagemInicial?: string;
}

export function FormularioDocumento({ documento, tipos, situacoes, anoInicial, mensagemInicial }: FormularioDocumentoProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarDocumento, { mensagem: mensagemInicial });
  const valor = (campo: keyof DocumentoDoFormulario) =>
    estado.valores ? (estado.valores[campo] ?? '') : (documento?.[campo] ?? (campo === 'ano' ? (anoInicial ?? '') : ''));
  const erros = estado.erros ?? {};
  const tipoId = valor('tipoId');
  const publicado = valor('publicado') || 'rascunho';

  return (
    <form action={acao} className="mt-6 space-y-6 rounded-md border border-gray-300 bg-white p-6">
      {documento ? <input type="hidden" name="id" value={documento.id} /> : null}
      {estado.erros ? <Aviso tipo="erro">Não foi possível salvar. Confira os campos marcados.</Aviso> : null}
      {estado.mensagem && !estado.erros ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}

      <div className="flex flex-wrap gap-6">
        <div className="min-w-0 grow basis-64">
          {/* `key`: o React redefine o formulário depois de salvar, e o <select> só volta ao valor certo remontando. */}
          <Selecao
            key={tipoId}
            rotulo="Tipo"
            name="tipoId"
            defaultValue={tipoId}
            erro={erros.tipoId}
            required
            opcoes={[{ valor: '', rotulo: 'Escolha o tipo' }, ...tipos.map((t) => ({ valor: t.id, rotulo: t.nome }))]}
          />
        </div>
        <div className="min-w-0 grow basis-32">
          <Campo rotulo="Número" name="numero" inputMode="numeric" defaultValue={valor('numero')} erro={erros.numero} required maxLength={7} />
        </div>
        <div className="min-w-0 grow basis-32">
          <Campo rotulo="Ano" name="ano" inputMode="numeric" defaultValue={valor('ano')} erro={erros.ano} required maxLength={4} />
        </div>
      </div>

      <AreaDeTexto
        rotulo="Ementa"
        name="ementa"
        rows={4}
        maxLength={2000}
        defaultValue={valor('ementa')}
        erro={erros.ementa}
        required
        ajuda="O resumo do que o documento trata, como no texto oficial."
      />

      <div className="flex flex-wrap gap-6">
        <div className="min-w-0 grow basis-48">
          <Campo
            type="date"
            rotulo="Data"
            name="data"
            defaultValue={valor('data')}
            erro={erros.data}
            required
            ajuda="Da publicação da lei ou da apresentação do projeto."
          />
        </div>
        <div className="min-w-0 grow basis-64">
          <Campo
            rotulo="Situação (opcional)"
            name="situacao"
            list="situacoes-de-documento"
            defaultValue={valor('situacao')}
            erro={erros.situacao}
            maxLength={100}
            ajuda="Ex.: Em tramitação, Aprovado, Sancionada. Escolha uma sugestão ou escreva outra."
          />
          <datalist id="situacoes-de-documento">
            {situacoes.map((situacao) => (
              <option key={situacao} value={situacao} />
            ))}
          </datalist>
        </div>
      </div>

      <Campo
        rotulo="Autoria (opcional)"
        name="autoria"
        defaultValue={valor('autoria')}
        erro={erros.autoria}
        maxLength={200}
        placeholder="Poder Executivo, Mesa Diretora, nome do vereador..."
      />

      <fieldset className="space-y-4 rounded-md border border-gray-300 p-4">
        <legend className="px-1 text-sm font-medium text-gray-900">Texto integral (opcional)</legend>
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
          rotulo="Ou o endereço do texto em outro site"
          name="arquivoUrl"
          defaultValue={valor('arquivoUrl')}
          erro={erros.arquivoUrl}
          maxLength={1000}
          placeholder="https://"
          ajuda="Use quando o texto está num sistema de leis ou no site antigo. Com PDF enviado, o endereço é ignorado."
        />
      </fieldset>

      <GrupoDeOpcoes
        key={publicado}
        legenda="Publicação no portal"
        name="publicado"
        opcoes={OPCOES_DE_PUBLICACAO}
        valorInicial={publicado}
        erro={erros.publicado}
      />

      <Botao pendente={pendente}>{documento ? 'Salvar alterações' : 'Criar documento'}</Botao>
    </form>
  );
}
