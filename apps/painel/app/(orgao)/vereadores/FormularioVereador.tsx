'use client';

import { useActionState } from 'react';
import { EditorDeTextoRico } from '@/components/EditorDeTextoRico';
import { Aviso, Botao, Campo, GrupoDeOpcoes } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { salvarVereador } from './acoes';

export interface VereadorDoFormulario {
  id: string;
  nome: string;
  slug: string;
  partido: string;
  biografia: string;
  email: string;
  telefone: string;
  gabinete: string;
  /** "sim" (em exercício) ou "nao" (fora do mandato). */
  ativo: string;
  ordem: string;
  fotoArquivoId: string;
  /** Para a prévia da foto enviada. */
  fotoChave: string;
  /** "1" quando a foto atual é a do conteúdo migrado (em outro site). */
  fotoMigrada: string;
}

interface FormularioVereadorProps {
  vereador?: VereadorDoFormulario;
  /** Ex.: "Vereador cadastrado." depois do redirecionamento. */
  mensagemInicial?: string;
}

const SITUACOES = [
  { valor: 'sim', rotulo: 'Em exercício', descricao: 'Aparece no portal: lista de vereadores, Mesa Diretora e comissões.' },
  { valor: 'nao', rotulo: 'Fora do mandato', descricao: 'Sai do portal, mas continua guardado aqui.' },
];

export function FormularioVereador({ vereador, mensagemInicial }: FormularioVereadorProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarVereador, { mensagem: mensagemInicial });
  // Depois de um erro, vale o que voltou da Server Action (inclusive "sem foto"); senão, o que está salvo.
  const valor = (campo: keyof VereadorDoFormulario) => (estado.valores ? (estado.valores[campo] ?? '') : (vereador?.[campo] ?? ''));
  const erros = estado.erros ?? {};
  const ativo = valor('ativo') || 'sim';
  const fotoId = valor('fotoArquivoId');
  const fotoChave = valor('fotoChave');
  const fotoMigrada = valor('fotoMigrada');
  const temFoto = Boolean(fotoId && fotoChave) || Boolean(fotoMigrada);

  return (
    <form action={acao} className="mt-6 space-y-6 cartao p-5 sm:p-6">
      {vereador ? <input type="hidden" name="id" value={vereador.id} /> : null}
      {estado.erros ? <Aviso tipo="erro">Não foi possível salvar. Confira os campos marcados.</Aviso> : null}
      {estado.mensagem && !estado.erros ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}

      <Campo
        rotulo="Nome parlamentar"
        name="nome"
        defaultValue={valor('nome')}
        erro={erros.nome}
        required
        maxLength={120}
        ajuda="Como aparece no portal (ex.: Professora Maria Silva)."
      />
      <Campo
        rotulo="Endereço no portal"
        name="slug"
        defaultValue={valor('slug')}
        erro={erros.slug}
        maxLength={120}
        ajuda="A página fica em /vereadores/endereço. Deixe em branco para criar a partir do nome. Mudar depois quebra os links antigos."
      />

      {/* Lado a lado só enquanto couber: com a fonte grande, um embaixo do outro. */}
      <div className="flex flex-wrap gap-6">
        <div className="min-w-0 grow basis-48">
          <Campo
            rotulo="Partido (opcional)"
            name="partido"
            defaultValue={valor('partido')}
            erro={erros.partido}
            maxLength={40}
            placeholder="Sigla, ex.: PSD"
          />
        </div>
        <div className="min-w-0 grow basis-48">
          <Campo
            rotulo="Ordem na lista (opcional)"
            name="ordem"
            inputMode="numeric"
            defaultValue={valor('ordem')}
            erro={erros.ordem}
            maxLength={4}
            ajuda="O menor número aparece primeiro; sem número, ordem alfabética."
          />
        </div>
      </div>

      <fieldset className="space-y-4 rounded-lg border border-linha p-4">
        <legend className="px-1 text-sm font-medium text-tinta">Foto (opcional)</legend>
        <input type="hidden" name="fotoArquivoId" value={fotoId} />
        <input type="hidden" name="fotoChave" value={fotoChave} />
        <input type="hidden" name="fotoMigrada" value={fotoMigrada} />
        {temFoto ? (
          <div className="flex flex-wrap items-start gap-4">
            {fotoId && fotoChave ? (
              // biome-ignore lint/performance/noImgElement: prévia servida pela rota do painel, já reduzida (480 px).
              <img
                src={`/api/arquivos/${fotoChave}?largura=480`}
                alt=""
                className="h-28 w-28 rounded-full border border-linha object-cover"
              />
            ) : null}
            <div className="space-y-2 text-sm">
              <p className="text-tinta-suave">
                {fotoId && fotoChave
                  ? 'Foto atual. Para trocar, envie outra abaixo.'
                  : 'A foto atual veio do conteúdo migrado (está em outro site). Para trocar, envie outra abaixo.'}
              </p>
              <label className="flex items-center gap-2">
                <input key={fotoId || fotoMigrada} type="checkbox" name="removerFoto" className="h-4 w-4 accent-marca" />
                Remover a foto
              </label>
            </div>
          </div>
        ) : null}
        <Campo
          type="file"
          rotulo={temFoto ? 'Trocar a foto' : 'Enviar foto'}
          name="foto"
          accept="image/jpeg,image/png,image/webp"
          erro={erros.foto}
          ajuda="JPG, PNG ou WebP, até 10 MB. O portal mostra a foto num círculo: prefira uma de rosto, centralizada. Ela é guardada sem os dados de localização."
        />
      </fieldset>

      <EditorDeTextoRico
        rotulo="Biografia (opcional)"
        name="biografia"
        valorInicial={valor('biografia')}
        erro={erros.biografia}
        ajuda="Até 10 mil caracteres. No portal, os subtítulos ficam dentro da seção “Biografia”. Os botões acima do texto dão negrito, itálico, subtítulos, listas, citação e link. Ao colar do Word ou de um site, fica só essa formatação."
      />

      <fieldset className="space-y-4 rounded-lg border border-linha p-4">
        <legend className="px-1 text-sm font-medium text-tinta">Contato do gabinete (opcional)</legend>
        <div className="flex flex-wrap gap-6">
          <div className="min-w-0 grow basis-64">
            <Campo type="email" rotulo="E-mail" name="email" defaultValue={valor('email')} erro={erros.email} maxLength={120} />
          </div>
          <div className="min-w-0 grow basis-48">
            <Campo
              type="tel"
              rotulo="Telefone"
              name="telefone"
              defaultValue={valor('telefone')}
              erro={erros.telefone}
              maxLength={40}
              placeholder="(65) 3000-0001"
            />
          </div>
        </div>
        <Campo
          rotulo="Gabinete"
          name="gabinete"
          defaultValue={valor('gabinete')}
          erro={erros.gabinete}
          maxLength={120}
          placeholder="Gabinete 12, 2º andar"
        />
      </fieldset>

      <GrupoDeOpcoes key={ativo} legenda="Situação" name="ativo" opcoes={SITUACOES} valorInicial={ativo} erro={erros.ativo} />

      <Botao pendente={pendente}>{vereador ? 'Salvar alterações' : 'Cadastrar vereador'}</Botao>
    </form>
  );
}
