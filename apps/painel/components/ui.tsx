import { Icone, type NomeDoIcone } from '@portal/ui';
import Link from 'next/link';
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

/** Botão e link com cara de botão: resposta imediata ao toque (escala no pressionar). */
export const CLASSE_BOTAO =
  'movel inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-[transform,box-shadow,background-color,color] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca disabled:cursor-not-allowed disabled:opacity-60';

export const VARIANTES_DO_BOTAO = {
  primario:
    'bg-marca text-white shadow-[0_1px_2px_rgb(28_25_23/0.12),inset_0_1px_0_rgb(255_255_255/0.14)] hover:bg-marca-forte',
  secundario:
    'bg-white text-tinta shadow-[0_1px_2px_rgb(28_25_23/0.05)] ring-1 ring-linha-media ring-inset hover:bg-papel hover:ring-linha-forte',
  /** Ação de menor peso ao lado de outras (ex.: "Categorias", "Limpar"). */
  fantasma: 'text-tinta-suave hover:bg-stone-100 hover:text-tinta',
} as const;

/** Link com cara de botão (ex.: "Nova notícia"). */
export const CLASSE_LINK_BOTAO = `${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.primario}`;

export const CLASSE_LINK =
  'rounded text-marca underline decoration-marca/40 decoration-1 underline-offset-4 transition-colors hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca';

/** Título de um item nas listas (tabelas): texto escuro, a cor da marca e o sublinhado no passar do mouse. */
export const CLASSE_LINK_DA_LISTA =
  'rounded font-semibold text-tinta underline decoration-transparent underline-offset-4 transition-colors hover:text-marca hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca';

/** Campo de texto, seleção, área de texto e arquivo; também usado nos filtros das listas. */
export const CLASSE_CAMPO =
  'block min-h-10 w-full rounded-lg border border-linha-forte bg-white px-3 py-2 text-tinta shadow-[0_1px_2px_rgb(28_25_23/0.04)] placeholder:text-tinta-fraca transition-[border-color,box-shadow] hover:border-tinta-fraca focus-visible:border-marca focus-visible:shadow-[0_0_0_3px_rgb(37_70_196/0.15)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-marca aria-[invalid=true]:border-red-700 file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-1 file:text-sm file:font-semibold file:text-tinta hover:file:bg-stone-200';

const CLASSE_ROTULO = 'block text-sm font-medium text-tinta';

function descricaoDoCampo(id: string, ajuda?: ReactNode, erro?: string): string | undefined {
  const ids = [ajuda ? `${id}-ajuda` : null, erro ? `${id}-erro` : null].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}

function Erro({ id, erro }: { id: string; erro?: string }) {
  return erro ? (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-red-700">
      <Icone nome="alerta" className="mt-0.5 size-4" />
      {erro}
    </p>
  ) : null;
}

function Rodape({ id, ajuda, erro }: { id: string; ajuda?: ReactNode; erro?: string }) {
  return (
    <>
      {ajuda ? (
        <p id={`${id}-ajuda`} className="mt-1.5 text-[0.8125rem] leading-snug text-tinta-fraca">
          {ajuda}
        </p>
      ) : null}
      <Erro id={`${id}-erro`} erro={erro} />
    </>
  );
}

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string;
  name: string;
  erro?: string;
  ajuda?: ReactNode;
}

export function Campo({ rotulo, name, erro, ajuda, id, className, ...props }: CampoProps) {
  const campoId = id ?? name;
  return (
    <div className={className}>
      <label htmlFor={campoId} className={CLASSE_ROTULO}>
        {rotulo}
      </label>
      <input
        id={campoId}
        name={name}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricaoDoCampo(campoId, ajuda, erro)}
        className={`mt-1.5 ${CLASSE_CAMPO}`}
        {...props}
      />
      <Rodape id={campoId} ajuda={ajuda} erro={erro} />
    </div>
  );
}

interface SelecaoProps extends SelectHTMLAttributes<HTMLSelectElement> {
  rotulo: string;
  name: string;
  opcoes: readonly { valor: string; rotulo: string }[];
  erro?: string;
  ajuda?: ReactNode;
}

export function Selecao({ rotulo, name, opcoes, erro, ajuda, id, className, ...props }: SelecaoProps) {
  const campoId = id ?? name;
  return (
    <div className={className}>
      <label htmlFor={campoId} className={CLASSE_ROTULO}>
        {rotulo}
      </label>
      <select
        id={campoId}
        name={name}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricaoDoCampo(campoId, ajuda, erro)}
        className={`mt-1.5 ${CLASSE_CAMPO}`}
        {...props}
      >
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
      <Rodape id={campoId} ajuda={ajuda} erro={erro} />
    </div>
  );
}

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  pendente?: boolean;
  variante?: keyof typeof VARIANTES_DO_BOTAO;
}

export function Botao({ children, pendente, variante = 'primario', disabled, className = '', ...props }: BotaoProps) {
  return (
    <button
      type="submit"
      disabled={pendente || disabled}
      aria-busy={pendente || undefined}
      className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO[variante]} ${className}`}
      {...props}
    >
      {pendente ? <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" /> : null}
      {children}
    </button>
  );
}

const AVISOS = {
  erro: { cores: 'border-red-200 bg-red-50/80 text-red-900', icone: 'alerta', papel: 'alert' },
  sucesso: { cores: 'border-green-200 bg-green-50/80 text-green-900', icone: 'check', papel: 'status' },
  // Informação fixa da página: sem papel de anúncio, o leitor de tela lê na ordem.
  info: { cores: 'border-blue-200 bg-blue-50/80 text-blue-900', icone: 'informacao', papel: undefined },
} as const;

export function Aviso({ tipo, children }: { tipo: keyof typeof AVISOS; children: ReactNode }) {
  const { cores, icone, papel } = AVISOS[tipo];
  return (
    <p role={papel} className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm font-medium ${cores}`}>
      <Icone nome={icone} className="mt-0.5 size-4" />
      <span>{children}</span>
    </p>
  );
}

interface AreaDeTextoProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  rotulo: string;
  name: string;
  erro?: string;
  ajuda?: ReactNode;
}

export function AreaDeTexto({ rotulo, name, erro, ajuda, id, className, ...props }: AreaDeTextoProps) {
  const campoId = id ?? name;
  return (
    <div className={className}>
      <label htmlFor={campoId} className={CLASSE_ROTULO}>
        {rotulo}
      </label>
      <textarea
        id={campoId}
        name={name}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricaoDoCampo(campoId, ajuda, erro)}
        className={`mt-1.5 leading-relaxed ${CLASSE_CAMPO}`}
        {...props}
      />
      <Rodape id={campoId} ajuda={ajuda} erro={erro} />
    </div>
  );
}

interface GrupoDeOpcoesProps {
  legenda: string;
  name: string;
  opcoes: readonly { valor: string; rotulo: string; descricao?: string }[];
  valorInicial?: string;
  erro?: string;
}

/**
 * Botões de opção (radio) com legenda: o leitor de tela anuncia a pergunta e cada
 * resposta. Cada opção é um cartão inteiro clicável, marcado quando escolhido.
 */
export function GrupoDeOpcoes({ legenda, name, opcoes, valorInicial, erro }: GrupoDeOpcoesProps) {
  return (
    <fieldset aria-describedby={erro ? `${name}-erro` : undefined}>
      <legend className={CLASSE_ROTULO}>{legenda}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {opcoes.map((opcao) => (
          <label
            key={opcao.valor}
            className="flex min-w-0 grow basis-52 cursor-pointer items-start gap-3 rounded-lg border border-linha-media bg-white p-3.5 transition-colors hover:border-linha-forte has-checked:border-marca has-checked:bg-marca-suave has-checked:ring-1 has-checked:ring-marca has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-marca"
          >
            <input
              type="radio"
              name={name}
              value={opcao.valor}
              defaultChecked={opcao.valor === valorInicial}
              className="mt-0.5 size-4 shrink-0 accent-marca"
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-tinta">{opcao.rotulo}</span>
              {opcao.descricao ? <span className="mt-0.5 block text-sm text-tinta-fraca">{opcao.descricao}</span> : null}
            </span>
          </label>
        ))}
      </div>
      <Erro id={`${name}-erro`} erro={erro} />
    </fieldset>
  );
}

const TONS = {
  cinza: 'bg-stone-100 text-stone-800 ring-stone-200',
  verde: 'bg-green-50 text-green-900 ring-green-200',
  azul: 'bg-blue-50 text-blue-900 ring-blue-200',
  ambar: 'bg-amber-50 text-amber-900 ring-amber-300',
  vermelho: 'bg-red-50 text-red-900 ring-red-200',
} as const;

/** Etiqueta de situação. A cor só reforça: o texto diz tudo. */
export function Etiqueta({ tom, children }: { tom: keyof typeof TONS; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${TONS[tom]}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-70" />
      {children}
    </span>
  );
}

/** Situação do que tem "publicado" (evento, documento, item de transparência). */
export function EtiquetaDePublicacao({ publicado }: { publicado: boolean }) {
  return <Etiqueta tom={publicado ? 'verde' : 'cinza'}>{publicado ? 'Publicado' : 'Rascunho'}</Etiqueta>;
}

interface EstadoVazioProps {
  icone: NomeDoIcone;
  titulo: string;
  children?: ReactNode;
  /** Próximo passo (ex.: o link "Nova notícia" ou "Limpar filtros"). */
  acao?: ReactNode;
}

/**
 * Lista sem nada para mostrar: diz por quê e oferece o próximo passo. O texto fica num
 * `role="status"` para o leitor de tela anunciar depois de filtrar.
 */
export function EstadoVazio({ icone, titulo, children, acao }: EstadoVazioProps) {
  return (
    <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-linha-media bg-white/60 px-6 py-12 text-center">
      <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-stone-100 text-tinta-fraca">
        <Icone nome={icone} className="size-5" />
      </span>
      <div role="status" className="mt-4 max-w-md">
        <p className="font-semibold text-tinta">{titulo}</p>
        {children ? <p className="mt-1 text-sm text-tinta-suave">{children}</p> : null}
      </div>
      {acao ? <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{acao}</div> : null}
    </div>
  );
}

/** Ação principal de uma lista (ex.: "Nova notícia"): o botão da cor do painel, com o "+". */
export function LinkDeCriar({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={CLASSE_LINK_BOTAO}>
      <Icone nome="mais" className="size-4" />
      {children}
    </Link>
  );
}

/** Ação de apoio no topo de uma lista (ex.: "Categorias"). */
export function LinkSecundario({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}>
      {children}
    </Link>
  );
}

/** Volta a lista sem filtros, dentro do estado vazio. */
export function LinkLimparFiltros({ href }: { href: string }) {
  return (
    <Link href={href} className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}>
      Limpar filtros
    </Link>
  );
}

/** Quantos itens a lista tem (anunciado ao leitor de tela depois de filtrar). */
export function ContagemDaLista({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="mt-6 text-sm text-tinta-fraca">
      {children}
    </p>
  );
}
