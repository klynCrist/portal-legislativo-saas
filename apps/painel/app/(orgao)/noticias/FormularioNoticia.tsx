'use client';

import { useActionState } from 'react';
import { EditorDeTextoRico } from '@/components/EditorDeTextoRico';
import { AreaDeTexto, Aviso, Botao, Campo, GrupoDeOpcoes, Selecao } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { salvarNoticia } from './acoes';

export interface NoticiaDoFormulario {
  id: string;
  titulo: string;
  slug: string;
  resumo: string;
  conteudo: string;
  autor: string;
  categoriaId: string;
  status: string;
  /** "AAAA-MM-DDTHH:mm" no horário do órgão. */
  publicadaEm: string;
  imagemArquivoId: string;
  /** Para a prévia da imagem atual. */
  imagemChave: string;
  imagemDescricao: string;
  creditoImagem: string;
}

interface FormularioNoticiaProps {
  noticia?: NoticiaDoFormulario;
  categorias: { id: string; nome: string }[];
  /** Ex.: "Notícia criada." depois do redirecionamento. */
  mensagemInicial?: string;
}

const SITUACOES = [
  { valor: 'RASCUNHO', rotulo: 'Rascunho', descricao: 'Fica só no painel.' },
  { valor: 'PUBLICADA', rotulo: 'Publicada', descricao: 'Aparece no portal a partir da data de publicação.' },
  { valor: 'ARQUIVADA', rotulo: 'Arquivada', descricao: 'Sai do portal, mas continua guardada aqui.' },
];

export function FormularioNoticia({ noticia, categorias, mensagemInicial }: FormularioNoticiaProps) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(salvarNoticia, { mensagem: mensagemInicial });
  // Depois de um erro, vale o que voltou da Server Action (inclusive "sem imagem"); senão, o que está salvo.
  const valor = (campo: keyof NoticiaDoFormulario) => (estado.valores ? (estado.valores[campo] ?? '') : (noticia?.[campo] ?? ''));
  const erros = estado.erros ?? {};
  const categoria = valor('categoriaId');
  const imagemId = valor('imagemArquivoId');
  const imagemChave = valor('imagemChave');

  return (
    <form action={acao} className="mt-6 space-y-6 cartao p-5 sm:p-6">
      {noticia ? <input type="hidden" name="id" value={noticia.id} /> : null}
      {estado.erros ? <Aviso tipo="erro">Não foi possível salvar. Confira os campos marcados.</Aviso> : null}
      {estado.mensagem && !estado.erros ? <Aviso tipo="sucesso">{estado.mensagem}</Aviso> : null}

      <Campo rotulo="Título" name="titulo" defaultValue={valor('titulo')} erro={erros.titulo} required maxLength={200} />
      <Campo
        rotulo="Endereço no portal"
        name="slug"
        defaultValue={valor('slug')}
        erro={erros.slug}
        maxLength={120}
        ajuda="A notícia fica em /noticias/endereço. Deixe em branco para criar a partir do título."
      />
      <AreaDeTexto
        rotulo="Resumo (opcional)"
        name="resumo"
        rows={2}
        maxLength={300}
        defaultValue={valor('resumo')}
        erro={erros.resumo}
        ajuda="Aparece na lista de notícias e na busca. Até 300 caracteres."
      />
      <EditorDeTextoRico rotulo="Texto" name="conteudo" valorInicial={valor('conteudo')} erro={erros.conteudo} ajuda="Os botões acima do texto dão negrito, itálico, subtítulos, listas, citação e link. Ao colar do Word ou de um site, fica só essa formatação." />

      <fieldset className="space-y-4 rounded-lg border border-linha p-4">
        <legend className="px-1 text-sm font-medium text-tinta">Imagem (opcional)</legend>
        <input type="hidden" name="imagemArquivoId" value={imagemId} />
        <input type="hidden" name="imagemChave" value={imagemChave} />
        {imagemId && imagemChave ? (
          <div className="flex flex-wrap items-start gap-4">
            {/* biome-ignore lint/performance/noImgElement: prévia servida pela rota do painel, já reduzida (480 px). */}
            <img src={`/api/arquivos/${imagemChave}?largura=480`} alt="" className="h-28 w-auto rounded border border-linha" />
            <div className="space-y-2 text-sm">
              <p className="text-tinta-suave">Imagem atual. Para trocar, envie outra abaixo.</p>
              <label className="flex items-center gap-2">
                <input key={imagemId} type="checkbox" name="removerImagem" className="h-4 w-4 accent-marca" />
                Remover a imagem
              </label>
            </div>
          </div>
        ) : null}
        <Campo
          type="file"
          rotulo={imagemId ? 'Trocar a imagem' : 'Enviar imagem'}
          name="imagem"
          accept="image/jpeg,image/png,image/webp"
          erro={erros.imagem}
          ajuda="JPG, PNG ou WebP, até 10 MB. O portal guarda sem os dados de localização da foto."
        />
        <AreaDeTexto
          rotulo="Descrição da imagem"
          name="imagemDescricao"
          rows={2}
          maxLength={300}
          defaultValue={valor('imagemDescricao')}
          erro={erros.imagemDescricao}
          ajuda="Obrigatória quando há imagem: diga o que ou quem aparece nela, para quem não enxerga (eMAG)."
        />
        <Campo
          rotulo="Crédito (opcional)"
          name="creditoImagem"
          defaultValue={valor('creditoImagem')}
          erro={erros.creditoImagem}
          maxLength={120}
          placeholder="Foto: Assessoria de Comunicação"
        />
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <Campo
          rotulo="Assinatura (opcional)"
          name="autor"
          defaultValue={valor('autor')}
          erro={erros.autor}
          maxLength={120}
          placeholder="Assessoria de Comunicação"
        />
        {/* `key`: o React redefine o formulário depois de salvar, e o <select> só volta ao valor certo remontando. */}
        <Selecao
          key={categoria}
          rotulo="Categoria"
          name="categoriaId"
          defaultValue={categoria}
          erro={erros.categoriaId}
          opcoes={[{ valor: '', rotulo: 'Sem categoria' }, ...categorias.map((c) => ({ valor: c.id, rotulo: c.nome }))]}
        />
      </div>

      <GrupoDeOpcoes
        key={valor('status') || 'RASCUNHO'}
        legenda="Situação"
        name="status"
        opcoes={SITUACOES}
        valorInicial={valor('status') || 'RASCUNHO'}
        erro={erros.status}
      />
      <Campo
        type="datetime-local"
        rotulo="Data de publicação"
        name="publicadaEm"
        defaultValue={valor('publicadaEm')}
        erro={erros.publicadaEm}
        ajuda="No horário local do órgão. Em branco, publica na hora; uma data futura agenda a publicação."
      />

      <Botao pendente={pendente}>{noticia ? 'Salvar alterações' : 'Criar notícia'}</Botao>
    </form>
  );
}
