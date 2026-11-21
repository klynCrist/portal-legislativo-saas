'use client';

import { useActionState } from 'react';
import { AreaDeTexto, Aviso, Botao, Campo, GrupoDeOpcoes } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { OPCOES_DE_PUBLICACAO } from '@/lib/publicacao';
import { salvarEvento } from './acoes';

export interface EventoDoFormulario {
  id: string;
  titulo: string;
  tipo: string;
  descricao: string;
  /** "AAAA-MM-DDTHH:mm" no horário do órgão. */
  inicio: string;
  fim: string;
  local: string;
  linkTransmissao: string;
  /** "rascunho" ou "publicado". */
  publicado: string;
}

interface FormularioEventoProps {
  evento?: EventoDoFormulario;
  /** Para o campo "Tipo": os que o órgão já usou e os comuns. */
  tiposSugeridos: string[];
  /** Ex.: "Evento criado." depois do redirecionamento. */
  mensagemInicial?: string;
}

export function FormularioEvento({ evento, tiposSugeridos, mensagemInicial }: FormularioEventoProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarEvento, { mensagem: mensagemInicial });
  // Depois de um erro, vale o que voltou da Server Action; senão, o que está salvo.
  const valor = (campo: keyof EventoDoFormulario) => (estado.valores ? (estado.valores[campo] ?? '') : (evento?.[campo] ?? ''));
  const erros = estado.erros ?? {};
  const publicado = valor('publicado') || 'rascunho';

  return (
    <form action={acao} className="mt-6 space-y-6 rounded-md border border-gray-300 bg-white p-6">
      {evento ? <input type="hidden" name="id" value={evento.id} /> : null}
      {estado.erros ? <Aviso tipo="erro">Não foi possível salvar. Confira os campos marcados.</Aviso> : null}
      {estado.mensagem && !estado.erros ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}

      <Campo
        rotulo="Título"
        name="titulo"
        defaultValue={valor('titulo')}
        erro={erros.titulo}
        required
        maxLength={200}
        placeholder="45ª Sessão Ordinária"
      />
      <Campo
        rotulo="Tipo (opcional)"
        name="tipo"
        list="tipos-de-evento"
        defaultValue={valor('tipo')}
        erro={erros.tipo}
        maxLength={60}
        ajuda="Escolha uma sugestão ou escreva outro. Ajuda o cidadão a achar o evento na busca."
      />
      <datalist id="tipos-de-evento">
        {tiposSugeridos.map((tipo) => (
          <option key={tipo} value={tipo} />
        ))}
      </datalist>

      {/* Lado a lado só enquanto couber: com a fonte grande, um embaixo do outro. */}
      <div className="flex flex-wrap gap-6">
        <div className="min-w-0 grow basis-64">
          <Campo
            type="datetime-local"
            rotulo="Início"
            name="inicio"
            defaultValue={valor('inicio')}
            erro={erros.inicio}
            required
            ajuda="No horário local do órgão."
          />
        </div>
        <div className="min-w-0 grow basis-64">
          <Campo
            type="datetime-local"
            rotulo="Término (opcional)"
            name="fim"
            defaultValue={valor('fim')}
            erro={erros.fim}
            ajuda="Em evento de vários dias, o último dia e o horário."
          />
        </div>
      </div>

      <Campo
        rotulo="Local (opcional)"
        name="local"
        defaultValue={valor('local')}
        erro={erros.local}
        maxLength={200}
        placeholder="Plenário da Câmara"
      />
      <Campo
        type="url"
        rotulo="Transmissão (opcional)"
        name="linkTransmissao"
        defaultValue={valor('linkTransmissao')}
        erro={erros.linkTransmissao}
        maxLength={500}
        placeholder="https://"
        ajuda="Endereço da transmissão ao vivo ou da gravação."
      />
      <AreaDeTexto
        rotulo="Descrição (opcional)"
        name="descricao"
        rows={5}
        maxLength={5000}
        defaultValue={valor('descricao')}
        erro={erros.descricao}
        ajuda="Pauta, convidados, como participar."
      />
      <GrupoDeOpcoes
        key={publicado}
        legenda="Situação"
        name="publicado"
        opcoes={OPCOES_DE_PUBLICACAO}
        valorInicial={publicado}
        erro={erros.publicado}
      />

      <Botao pendente={pendente}>{evento ? 'Salvar alterações' : 'Criar evento'}</Botao>
    </form>
  );
}
