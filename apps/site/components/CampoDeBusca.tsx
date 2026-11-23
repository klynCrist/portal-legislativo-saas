import Form from 'next/form';
import { Icone } from './Icone';

interface CampoDeBuscaProps {
  id: string;
  /** Nome da região de busca para o leitor de tela. */
  rotuloDoFormulario: string;
  /** Rótulo do campo (fica só para o leitor de tela). */
  rotulo: string;
  placeholder: string;
  /** Termo já buscado: o `key` reinicia o campo quando a URL muda. */
  valor?: string;
  grande?: boolean;
  className?: string;
}

/**
 * Busca em pílula: ícone, campo e botão, com o anel de foco na caixa inteira.
 * Quando a caixa fica estreita (celular com a fonte grande), o botão vira só o
 * ícone e o campo fica com o espaço; o nome "Buscar" continua para o leitor de tela.
 */
export function CampoDeBusca({ id, rotuloDoFormulario, rotulo, placeholder, valor, grande = false, className = '' }: CampoDeBuscaProps) {
  return (
    <Form
      action="/busca"
      role="search"
      aria-label={rotuloDoFormulario}
      className={`@container nao-imprimir flex items-center gap-2 rounded-full border border-linha-forte bg-white py-1 pr-1 pl-4 transition-colors focus-within:border-primaria-forte focus-within:outline-2 focus-within:outline-primaria-forte hover:border-tinta-suave ${
        grande ? 'shadow-cartao sm:py-1.5 sm:pr-1.5 sm:pl-5' : ''
      } ${className}`}
    >
      <Icone nome="busca" className="size-5 text-tinta-fraca @max-[18rem]:hidden" />
      <label htmlFor={id} className="sr-only">
        {rotulo}
      </label>
      <input
        key={valor}
        id={id}
        name="q"
        type="search"
        defaultValue={valor}
        placeholder={placeholder}
        className={`min-w-0 flex-1 bg-transparent text-tinta placeholder:text-tinta-fraca focus:outline-none ${grande ? 'py-2 sm:text-lg' : 'py-1.5'}`}
      />
      <button type="submit" className="botao botao-primario min-h-10 shrink-0 rounded-full px-4 py-2 @max-[18rem]:px-3">
        <Icone nome="busca" className="hidden size-5 @max-[18rem]:block" />
        <span className="@max-[18rem]:sr-only">Buscar</span>
      </button>
    </Form>
  );
}
