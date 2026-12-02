'use client';

import { useActionState } from 'react';
import { CampoDoPdf } from '@/components/CampoDoPdf';
import { AreaDeTexto, Aviso, Botao, GrupoDeOpcoes } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';

interface FormularioDeRespostaProps {
  /** Server Action que recebe o `id`, a decisão, o texto e o PDF. */
  acao: (anterior: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  id: string;
  /** Opções da decisão, com a explicação de cada uma (vêm da página). */
  decisoes: readonly { valor: string; rotulo: string; descricao: string }[];
  legenda: string;
  rotuloDoTexto: string;
  ajudaDoTexto: string;
  /** Onde o cidadão baixa o PDF (ex.: "pela consulta do pedido"). */
  ajudaDoPdf?: string;
  botao: string;
}

/**
 * Resposta com decisão, texto e PDF opcional: pedido e recurso do e-SIC, solicitação do
 * titular (LGPD). Feito, a action redireciona com o aviso.
 */
export function FormularioDeResposta({
  acao,
  id,
  decisoes,
  legenda,
  rotuloDoTexto,
  ajudaDoTexto,
  ajudaDoPdf = 'O cidadão baixa pela consulta do pedido.',
  botao,
}: FormularioDeRespostaProps) {
  const [estado, executar, pendente] = useActionState<EstadoFormulario, FormData>(acao, {});
  const valores = estado.valores ?? {};
  const erros = estado.erros ?? {};
  const decisao = valores.decisao ?? '';

  return (
    <form action={executar} className="space-y-6">
      <input type="hidden" name="id" value={id} />
      {erros.geral ? <Aviso tipo="erro">{erros.geral}</Aviso> : null}
      {Object.keys(erros).some((campo) => campo !== 'geral') ? (
        <Aviso tipo="erro">Não foi possível salvar. Confira os campos marcados.</Aviso>
      ) : null}
      <GrupoDeOpcoes key={decisao} legenda={legenda} name="decisao" opcoes={decisoes} valorInicial={decisao} erro={erros.decisao} />
      <AreaDeTexto
        id={`resposta-${id}`}
        rotulo={rotuloDoTexto}
        name="resposta"
        rows={8}
        maxLength={10_000}
        defaultValue={valores.resposta ?? ''}
        erro={erros.resposta}
        ajuda={ajudaDoTexto}
        required
      />
      <CampoDoPdf
        arquivoId={valores.arquivoId ?? ''}
        arquivoChave={valores.arquivoChave ?? ''}
        arquivoNome={valores.arquivoNome ?? ''}
        erro={erros.arquivo}
        rotulo="Documento anexado (opcional)"
        ajuda={`PDF de até 20 MB, conferido pelo conteúdo. ${ajudaDoPdf}`}
      />
      <Botao pendente={pendente}>{botao}</Botao>
    </form>
  );
}
