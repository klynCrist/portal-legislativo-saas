import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

/** Link com cara de botão (ex.: "Nova notícia"). */
export const CLASSE_LINK_BOTAO =
  'inline-flex items-center justify-center rounded-md bg-blue-800 px-4 py-2 font-medium text-white hover:bg-blue-900 focus:outline-2 focus:outline-offset-2 focus:outline-blue-800';

export const CLASSE_LINK = 'text-blue-800 underline hover:no-underline focus:outline-2 focus:outline-offset-2 focus:outline-blue-800';

const CLASSE_CAMPO =
  'mt-1 block w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-gray-900 focus:border-blue-800 focus:outline-2 focus:outline-blue-800 aria-[invalid=true]:border-red-700';

function descricaoDoCampo(id: string, ajuda?: string, erro?: string): string | undefined {
  const ids = [ajuda ? `${id}-ajuda` : null, erro ? `${id}-erro` : null].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}

function Rodape({ id, ajuda, erro }: { id: string; ajuda?: string; erro?: string }) {
  return (
    <>
      {ajuda ? (
        <p id={`${id}-ajuda`} className="mt-1 text-sm text-gray-600">
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={`${id}-erro`} className="mt-1 text-sm text-red-700">
          {erro}
        </p>
      ) : null}
    </>
  );
}

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string;
  name: string;
  erro?: string;
  ajuda?: string;
}

export function Campo({ rotulo, name, erro, ajuda, id, ...props }: CampoProps) {
  const campoId = id ?? name;
  return (
    <div>
      <label htmlFor={campoId} className="block text-sm font-medium text-gray-900">
        {rotulo}
      </label>
      <input
        id={campoId}
        name={name}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricaoDoCampo(campoId, ajuda, erro)}
        className={CLASSE_CAMPO}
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
  ajuda?: string;
}

export function Selecao({ rotulo, name, opcoes, erro, ajuda, id, ...props }: SelecaoProps) {
  const campoId = id ?? name;
  return (
    <div>
      <label htmlFor={campoId} className="block text-sm font-medium text-gray-900">
        {rotulo}
      </label>
      <select
        id={campoId}
        name={name}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricaoDoCampo(campoId, ajuda, erro)}
        className={CLASSE_CAMPO}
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
  variante?: 'primario' | 'secundario';
}

export function Botao({ children, pendente, variante = 'primario', disabled, ...props }: BotaoProps) {
  const cores =
    variante === 'primario'
      ? 'bg-blue-800 text-white hover:bg-blue-900'
      : 'border border-gray-500 bg-white text-gray-900 hover:bg-gray-100';
  return (
    <button
      type="submit"
      disabled={pendente || disabled}
      aria-busy={pendente || undefined}
      className={`inline-flex items-center justify-center rounded-md px-4 py-2 font-medium focus:outline-2 focus:outline-offset-2 focus:outline-blue-800 disabled:opacity-60 ${cores}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Aviso({ tipo, children }: { tipo: 'erro' | 'sucesso'; children: ReactNode }) {
  const cores =
    tipo === 'erro'
      ? 'border-red-300 bg-red-50 text-red-800'
      : 'border-green-300 bg-green-50 text-green-800';
  return (
    <p role={tipo === 'erro' ? 'alert' : 'status'} className={`rounded-md border p-3 text-sm ${cores}`}>
      {children}
    </p>
  );
}

interface AreaDeTextoProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  rotulo: string;
  name: string;
  erro?: string;
  ajuda?: string;
}

export function AreaDeTexto({ rotulo, name, erro, ajuda, id, ...props }: AreaDeTextoProps) {
  const campoId = id ?? name;
  return (
    <div>
      <label htmlFor={campoId} className="block text-sm font-medium text-gray-900">
        {rotulo}
      </label>
      <textarea
        id={campoId}
        name={name}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricaoDoCampo(campoId, ajuda, erro)}
        className={CLASSE_CAMPO}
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

/** Botões de opção (radio) com legenda: o leitor de tela anuncia a pergunta e cada resposta. */
export function GrupoDeOpcoes({ legenda, name, opcoes, valorInicial, erro }: GrupoDeOpcoesProps) {
  return (
    <fieldset aria-describedby={erro ? `${name}-erro` : undefined}>
      <legend className="text-sm font-medium text-gray-900">{legenda}</legend>
      <div className="mt-2 space-y-2">
        {opcoes.map((opcao) => (
          <label key={opcao.valor} className="flex items-start gap-2">
            <input
              type="radio"
              name={name}
              value={opcao.valor}
              defaultChecked={opcao.valor === valorInicial}
              className="mt-1 h-4 w-4 accent-blue-800"
            />
            <span>
              <span className="font-medium text-gray-900">{opcao.rotulo}</span>
              {opcao.descricao ? <span className="block text-sm text-gray-600">{opcao.descricao}</span> : null}
            </span>
          </label>
        ))}
      </div>
      {erro ? (
        <p id={`${name}-erro`} className="mt-1 text-sm text-red-700">
          {erro}
        </p>
      ) : null}
    </fieldset>
  );
}

const TONS = {
  cinza: 'border-gray-400 bg-gray-100 text-gray-800',
  verde: 'border-green-600 bg-green-50 text-green-800',
  azul: 'border-blue-600 bg-blue-50 text-blue-900',
  ambar: 'border-amber-600 bg-amber-50 text-amber-900',
} as const;

/** Etiqueta de situação. A cor só reforça: o texto diz tudo. */
export function Etiqueta({ tom, children }: { tom: keyof typeof TONS; children: ReactNode }) {
  return <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${TONS[tom]}`}>{children}</span>;
}

/** Situação do que tem "publicado" (evento, documento, item de transparência). */
export function EtiquetaDePublicacao({ publicado }: { publicado: boolean }) {
  return <Etiqueta tom={publicado ? 'verde' : 'cinza'}>{publicado ? 'Publicado' : 'Rascunho'}</Etiqueta>;
}
