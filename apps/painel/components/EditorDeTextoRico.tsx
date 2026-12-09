'use client';

import { enderecoDigitado, enderecoDoLink, htmlParaOEditor } from '@portal/ui';
import Blockquote from '@tiptap/extension-blockquote';
import Bold from '@tiptap/extension-bold';
import Documento from '@tiptap/extension-document';
import HardBreak from '@tiptap/extension-hard-break';
import Heading from '@tiptap/extension-heading';
import Italic from '@tiptap/extension-italic';
import LinkDoTexto from '@tiptap/extension-link';
import { BulletList, ListItem, ListKeymap, OrderedList } from '@tiptap/extension-list';
import Paragrafo from '@tiptap/extension-paragraph';
import Texto from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';
import { type Editor, EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';

/**
 * Só o que a vitrine desenha (`@portal/ui/texto-rico`): parágrafo, subtítulo e subtítulo
 * menor, listas, citação, negrito, itálico, quebra de linha e link. Colar do Word ou de um
 * site deixa só isso; o servidor limpa de novo ao gravar.
 */
const EXTENSOES = [
  Documento,
  Paragrafo,
  Texto,
  Bold,
  Italic,
  Heading.configure({ levels: [2, 3] }),
  BulletList,
  OrderedList,
  ListItem,
  ListKeymap,
  Blockquote,
  HardBreak,
  // Com o autolink, o Tiptap deixa o link "inclusivo": o que se digita logo depois dele
  // entra no link. Aqui não: o link termina onde a pessoa o pôs.
  LinkDoTexto.extend({ inclusive: () => false }).configure({
    openOnClick: false,
    autolink: true,
    linkOnPaste: true,
    defaultProtocol: 'https',
    protocols: ['mailto', 'tel'],
    // Sem target e sem rel: o link abre na mesma aba, como o eMAG recomenda.
    HTMLAttributes: { target: null, rel: null, class: null },
    isAllowedUri: (endereco) => enderecoDoLink(endereco) !== null,
    shouldAutoLink: (endereco) => enderecoDigitado(endereco) !== null,
  }),
  UndoRedo,
];

const CLASSE_DA_AREA =
  'editor-texto-rico min-h-48 w-full rounded-b-xl border border-t-0 border-linha-forte bg-white px-4 py-3 leading-relaxed text-tinta focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-marca aria-[invalid=true]:border-red-700';

const CLASSE_DO_BOTAO_PRINCIPAL =
  'inline-flex min-h-9 items-center rounded-lg bg-marca px-3 text-sm font-semibold text-white transition-colors hover:bg-marca-forte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca';

const CLASSE_DO_BOTAO =
  'inline-flex min-h-9 items-center rounded-lg px-2.5 text-sm font-semibold text-tinta-suave transition-colors hover:bg-stone-100 hover:text-tinta focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-marca aria-pressed:bg-marca-suave aria-pressed:text-marca-forte aria-pressed:ring-1 aria-pressed:ring-marca aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:bg-transparent';

interface EditorDeTextoRicoProps {
  rotulo: string;
  /** Campo do formulário: o HTML vai num campo oculto com este nome. */
  name?: string;
  /** O que está gravado (HTML do editor ou o texto de antes dele, em parágrafos). */
  valorInicial?: string;
  /** Valor controlado de fora (construtor): desfazer e versão restaurada chegam por aqui. */
  valor?: string;
  /** A cada mudança, com o HTML (vazio quando não há texto). */
  aoMudar?: (html: string) => void;
  erro?: string;
  ajuda?: ReactNode;
  id?: string;
  /** Sem edição (o construtor pede enquanto publica, por exemplo). */
  somenteLeitura?: boolean;
  className?: string;
}

type Botao = {
  chave: string;
  rotulo: ReactNode;
  /** Dica com o atalho do teclado (o nome do botão é o texto dele). */
  titulo?: string;
  atalho?: string;
  ativo?: (estado: EstadoDaBarra) => boolean;
  podeUsar?: (estado: EstadoDaBarra) => boolean;
  agir: (editor: Editor) => void;
};

interface EstadoDaBarra {
  negrito: boolean;
  italico: boolean;
  subtitulo: boolean;
  subtituloMenor: boolean;
  lista: boolean;
  listaNumerada: boolean;
  citacao: boolean;
  link: boolean;
  podeDesfazer: boolean;
  podeRefazer: boolean;
}

/**
 * Editor de texto rico do painel (notícias, "Sobre", biografias e o bloco Texto do
 * construtor). A barra é uma `toolbar`: um Tab entra nela e as setas andam entre os
 * botões; Ctrl+B, Ctrl+I e Ctrl+K (link) funcionam no texto.
 */
export function EditorDeTextoRico({ rotulo, name, valorInicial, valor, aoMudar, erro, ajuda, id, somenteLeitura = false, className }: EditorDeTextoRicoProps) {
  const automatico = useId();
  const campoId = id ?? name ?? automatico;
  const rotuloId = `${campoId}-rotulo`;
  const descricao = [ajuda ? `${campoId}-ajuda` : null, erro ? `${campoId}-erro` : null].filter(Boolean).join(' ') || undefined;

  const [html, setHtml] = useState(() => htmlParaOEditor(valorInicial ?? valor ?? ''));
  const [painelDoLink, setPainelDoLink] = useState(false);
  const [endereco, setEndereco] = useState('');
  const [erroDoLink, setErroDoLink] = useState<string | null>(null);
  const [foco, setFoco] = useState(0);
  const barra = useRef<HTMLDivElement>(null);
  const campoDoLink = useRef<HTMLInputElement>(null);
  const aoMudarAtual = useRef(aoMudar);
  aoMudarAtual.current = aoMudar;
  const abrirLinkAtual = useRef(abrirLink);
  abrirLinkAtual.current = abrirLink;

  const editor = useEditor({
    immediatelyRender: false,
    extensions: EXTENSOES,
    content: html,
    editorProps: {
      attributes: atributosDaArea(campoId, rotuloId, descricao, erro),
      handleKeyDown: (_vista, evento) => {
        if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
          evento.preventDefault();
          abrirLinkAtual.current();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: atual }) => {
      const novo = atual.isEmpty ? '' : atual.getHTML();
      setHtml(novo);
      aoMudarAtual.current?.(novo);
    },
  });

  // Erro e ajuda mudam depois de salvar: os atributos da área acompanham.
  useEffect(() => {
    editor?.setOptions({ editorProps: { ...editor.options.editorProps, attributes: atributosDaArea(campoId, rotuloId, descricao, erro) } });
  }, [editor, campoId, rotuloId, descricao, erro]);

  // Valor que muda de fora (construtor: desfazer, versão restaurada), sem atrapalhar quem digita.
  useEffect(() => {
    if (!editor || valor === undefined || editor.isFocused) return;
    const novo = htmlParaOEditor(valor);
    if (novo !== (editor.isEmpty ? '' : editor.getHTML())) {
      editor.commands.setContent(novo, { emitUpdate: false });
      setHtml(novo);
    }
  }, [editor, valor]);

  useEffect(() => {
    if (painelDoLink) campoDoLink.current?.focus();
  }, [painelDoLink]);

  useEffect(() => {
    editor?.setEditable(!somenteLeitura);
  }, [editor, somenteLeitura]);

  const estado = useEditorState({
    editor,
    selector: ({ editor: atual }): EstadoDaBarra | null =>
      atual
        ? {
            negrito: atual.isActive('bold'),
            italico: atual.isActive('italic'),
            subtitulo: atual.isActive('heading', { level: 2 }),
            subtituloMenor: atual.isActive('heading', { level: 3 }),
            lista: atual.isActive('bulletList'),
            listaNumerada: atual.isActive('orderedList'),
            citacao: atual.isActive('blockquote'),
            link: atual.isActive('link'),
            podeDesfazer: atual.can().undo(),
            podeRefazer: atual.can().redo(),
          }
        : null,
  });

  function abrirLink() {
    if (!editor) return;
    setEndereco(editor.getAttributes('link').href ?? '');
    setErroDoLink(null);
    setPainelDoLink(true);
  }

  function fecharLink() {
    setPainelDoLink(false);
    setErroDoLink(null);
    editor?.commands.focus();
  }

  function aplicarLink() {
    if (!editor) return;
    const href = enderecoDigitado(endereco);
    if (!href) {
      setErroDoLink('Use uma página do portal (/noticias), um site (https://…), um e-mail ou um telefone.');
      return;
    }
    if (editor.state.selection.empty && !editor.isActive('link')) {
      // Nada selecionado: o próprio endereço vira o texto do link.
      editor.chain().focus().insertContent({ type: 'text', text: endereco.trim(), marks: [{ type: 'link', attrs: { href } }] }).run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    }
    setPainelDoLink(false);
  }

  function tirarLink() {
    editor?.chain().focus().extendMarkRange('link').unsetLink().run();
    setPainelDoLink(false);
  }

  const botoes: Botao[] = [
    { chave: 'negrito', rotulo: <strong>Negrito</strong>, titulo: 'Negrito (Ctrl+B)', atalho: 'Control+B', ativo: (e) => e.negrito, agir: (ed) => ed.chain().focus().toggleBold().run() },
    { chave: 'italico', rotulo: <em>Itálico</em>, titulo: 'Itálico (Ctrl+I)', atalho: 'Control+I', ativo: (e) => e.italico, agir: (ed) => ed.chain().focus().toggleItalic().run() },
    { chave: 'subtitulo', rotulo: 'Subtítulo', ativo: (e) => e.subtitulo, agir: (ed) => ed.chain().focus().toggleHeading({ level: 2 }).run() },
    { chave: 'subtitulo-menor', rotulo: 'Subtítulo menor', ativo: (e) => e.subtituloMenor, agir: (ed) => ed.chain().focus().toggleHeading({ level: 3 }).run() },
    { chave: 'lista', rotulo: 'Lista', ativo: (e) => e.lista, agir: (ed) => ed.chain().focus().toggleBulletList().run() },
    { chave: 'lista-numerada', rotulo: 'Lista numerada', ativo: (e) => e.listaNumerada, agir: (ed) => ed.chain().focus().toggleOrderedList().run() },
    { chave: 'citacao', rotulo: 'Citação', ativo: (e) => e.citacao, agir: (ed) => ed.chain().focus().toggleBlockquote().run() },
    { chave: 'link', rotulo: 'Link', titulo: 'Link (Ctrl+K)', atalho: 'Control+K', ativo: (e) => e.link, agir: () => abrirLink() },
    { chave: 'desfazer', rotulo: 'Desfazer', titulo: 'Desfazer (Ctrl+Z)', atalho: 'Control+Z', podeUsar: (e) => e.podeDesfazer, agir: (ed) => ed.chain().focus().undo().run() },
    { chave: 'refazer', rotulo: 'Refazer', titulo: 'Refazer (Ctrl+Shift+Z)', atalho: 'Control+Shift+Z', podeUsar: (e) => e.podeRefazer, agir: (ed) => ed.chain().focus().redo().run() },
  ];

  // Barra como "toolbar" (WAI-ARIA): um ponto de Tab e as setas entre os botões.
  function aoTeclarNaBarra(evento: KeyboardEvent<HTMLDivElement>) {
    const lista = [...(barra.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const atual = lista.indexOf(document.activeElement as HTMLButtonElement);
    if (atual < 0) return;
    const destinos: Record<string, number> = {
      ArrowRight: (atual + 1) % lista.length,
      ArrowLeft: (atual - 1 + lista.length) % lista.length,
      Home: 0,
      End: lista.length - 1,
    };
    const proximo = destinos[evento.key];
    if (proximo === undefined) return;
    evento.preventDefault();
    setFoco(proximo);
    lista[proximo]?.focus();
  }

  return (
    <div className={className}>
      <p id={rotuloId} className="block text-sm font-semibold text-tinta">
        {rotulo}
      </p>
      <div
        ref={barra}
        role="toolbar"
        aria-label={`Formatação: ${rotulo}`}
        aria-controls={campoId}
        onKeyDown={aoTeclarNaBarra}
        className="mt-1.5 flex flex-wrap gap-1 rounded-t-xl border border-linha-forte bg-papel p-1.5"
      >
        {botoes.map((botao, indice) => {
          const indisponivel = !estado || somenteLeitura || (botao.podeUsar ? !botao.podeUsar(estado) : false);
          return (
            <button
              key={botao.chave}
              type="button"
              tabIndex={indice === foco ? 0 : -1}
              title={botao.titulo}
              aria-keyshortcuts={botao.atalho}
              aria-pressed={botao.ativo && estado ? botao.ativo(estado) : undefined}
              aria-disabled={indisponivel || undefined}
              onFocus={() => setFoco(indice)}
              onClick={() => {
                if (!indisponivel && editor) botao.agir(editor);
              }}
              className={CLASSE_DO_BOTAO}
            >
              {botao.rotulo}
            </button>
          );
        })}
      </div>

      {painelDoLink ? (
        <fieldset className="border border-t-0 border-linha-forte bg-marca-suave/40 p-3">
          <legend className="sr-only">Link no texto</legend>
          <label htmlFor={`${campoId}-link`} className="block text-sm font-semibold text-tinta">
            Endereço do link
          </label>
          <div className="mt-1.5 flex flex-wrap items-start gap-2">
            <input
              ref={campoDoLink}
              id={`${campoId}-link`}
              type="text"
              inputMode="url"
              autoComplete="off"
              value={endereco}
              onChange={(evento) => setEndereco(evento.target.value)}
              onKeyDown={(evento) => {
                // Enter aplica o link (sem enviar o formulário); Esc fecha.
                if (evento.key === 'Enter') {
                  evento.preventDefault();
                  aplicarLink();
                } else if (evento.key === 'Escape') {
                  evento.preventDefault();
                  fecharLink();
                }
              }}
              aria-invalid={erroDoLink ? true : undefined}
              aria-describedby={`${campoId}-link-ajuda${erroDoLink ? ` ${campoId}-link-erro` : ''}`}
              className="min-h-10 min-w-0 grow basis-64 rounded-lg border border-linha-forte bg-white px-3 py-1.5 text-tinta focus-visible:outline-2 focus-visible:outline-marca"
            />
            <button type="button" onClick={aplicarLink} className={CLASSE_DO_BOTAO_PRINCIPAL}>
              Aplicar
            </button>
            {estado?.link ? (
              <button type="button" onClick={tirarLink} className={CLASSE_DO_BOTAO}>
                Tirar o link
              </button>
            ) : null}
            <button type="button" onClick={fecharLink} className={CLASSE_DO_BOTAO}>
              Cancelar
            </button>
          </div>
          <p id={`${campoId}-link-ajuda`} className="mt-1.5 text-sm text-tinta-fraca">
            Página do portal (como /noticias), site (https://…), e-mail ou telefone. Link para outro site ganha o aviso “site externo” no portal.
          </p>
          {erroDoLink ? (
            <p id={`${campoId}-link-erro`} role="alert" className="mt-1 text-sm font-semibold text-red-700">
              {erroDoLink}
            </p>
          ) : null}
        </fieldset>
      ) : null}

      <EditorContent editor={editor} />
      {/* Antes de o editor montar (e sem JavaScript), a área já tem o tamanho certo. */}
      {editor ? null : <div aria-hidden="true" className={`${CLASSE_DA_AREA} text-tinta-fraca`} />}
      {name ? <input type="hidden" name={name} value={html} /> : null}

      {ajuda ? (
        <p id={`${campoId}-ajuda`} className="mt-1.5 text-sm text-tinta-fraca">
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={`${campoId}-erro`} className="mt-1.5 text-sm font-semibold text-red-700">
          {erro}
        </p>
      ) : null}
    </div>
  );
}

function atributosDaArea(id: string, rotuloId: string, descricao: string | undefined, erro: string | undefined): Record<string, string> {
  return {
    id,
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-labelledby': rotuloId,
    ...(descricao ? { 'aria-describedby': descricao } : {}),
    ...(erro ? { 'aria-invalid': 'true' } : {}),
    class: CLASSE_DA_AREA,
  };
}
