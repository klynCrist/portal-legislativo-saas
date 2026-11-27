import { Icone } from '@portal/ui';
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

/** Botão e link com cara de botão: resposta imediata ao toque (escala no pressionar). */
export const CLASSE_BOTAO =
  'movel inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-[transform,box-shadow,background-color] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca disabled:cursor-not-allowed disabled:opacity-60';

export const VARIANTES_DO_BOTAO = {
  primario: 'bg-marca text-white shadow-sm hover:bg-marca-forte hover:shadow-md',
  secundario: 'bg-white text-tinta ring-1 ring-linha-forte ring-inset hover:bg-papel hover:ring-tinta-suave',
} as const;

/** Link com cara de botão (ex.: "Nova notícia"). */
export const CLASSE_LINK_BOTAO = `${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.primario}`;

export const CLASSE_LINK =
  'rounded text-marca underline decoration-1 underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca';

/** Campo de texto, seleção, área de texto e arquivo; também usado nos filtros das listas. */
export const CLASSE_CAMPO =
  'block min-h-11 w-full rounded-xl border border-linha-forte bg-white px-3.5 py-2 text-tinta placeholder:text-tinta-fraca transition-colors hover:border-tinta-suave focus-visible:border-marca focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-marca aria-[invalid=true]:border-red-700 file:mr-3 file:rounded-lg file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-tinta hover:file:bg-stone-200';

const CLASSE_ROTULO = 'block text-sm font-semibold text-tinta';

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
        <p id={`${id}-ajuda`} className="mt-1.5 text-sm text-tinta-fraca">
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
  erro: { cores: 'border-red-200 bg-red-50 text-red-900', icone: 'alerta', papel: 'alert' },
  sucesso: { cores: 'border-green-200 bg-green-50 text-green-900', icone: 'check', papel: 'status' },
  // Informação fixa da página: sem papel de anúncio, o leitor de tela lê na ordem.
  info: { cores: 'border-blue-200 bg-blue-50 text-blue-900', icone: 'externo', papel: undefined },
} as const;

export function Aviso({ tipo, children }: { tipo: keyof typeof AVISOS; children: ReactNode }) {
  const { cores, icone, papel } = AVISOS[tipo];
  return (
    <p role={papel} className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm font-medium ${cores}`}>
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
            className="flex min-w-0 grow basis-52 cursor-pointer items-start gap-3 rounded-xl border border-linha bg-white p-3.5 transition-colors hover:border-linha-forte has-checked:border-marca has-checked:bg-marca-suave has-checked:ring-1 has-checked:ring-marca"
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
  cinza: 'bg-stone-100 text-stone-800 ring-stone-300',
  verde: 'bg-green-50 text-green-900 ring-green-200',
  azul: 'bg-blue-50 text-blue-900 ring-blue-200',
  ambar: 'bg-amber-50 text-amber-900 ring-amber-300',
  vermelho: 'bg-red-50 text-red-900 ring-red-200',
} as const;

/** Etiqueta de situação. A cor só reforça: o texto diz tudo. */
export function Etiqueta({ tom, children }: { tom: keyof typeof TONS; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${TONS[tom]}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-70" />
      {children}
    </span>
  );
}

/** Situação do que tem "publicado" (evento, documento, item de transparência). */
export function EtiquetaDePublicacao({ publicado }: { publicado: boolean }) {
  return <Etiqueta tom={publicado ? 'verde' : 'cinza'}>{publicado ? 'Publicado' : 'Rascunho'}</Etiqueta>;
}
