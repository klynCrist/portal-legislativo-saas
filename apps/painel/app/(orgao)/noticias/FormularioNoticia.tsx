'use client';

import { useActionState } from 'react';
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
  const valor = (campo: keyof NoticiaDoFormulario) => estado.valores?.[campo] ?? noticia?.[campo] ?? '';
  const erros = estado.erros ?? {};
  const categoria = valor('categoriaId');

  return (
    <form action={acao} className="mt-6 space-y-6 rounded-md border border-gray-300 bg-white p-6">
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
      <AreaDeTexto
        rotulo="Texto"
        name="conteudo"
        rows={14}
        defaultValue={valor('conteudo')}
        erro={erros.conteudo}
        required
        ajuda="Separe os parágrafos com uma linha em branco."
      />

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
