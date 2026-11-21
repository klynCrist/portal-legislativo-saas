import { z } from 'zod';

/** Estado que as Server Actions de formulário devolvem para o `useActionState`. */
export interface EstadoFormulario {
  erros?: Record<string, string>;
  mensagem?: string;
  /** O que a pessoa digitou, para não perder ao mostrar os erros. */
  valores?: Record<string, string>;
}

export function primeiroErroPorCampo(erro: z.ZodError): Record<string, string> {
  return Object.fromEntries(
    Object.entries(z.flattenError(erro).fieldErrors).map(([campo, mensagens]) => [
      campo,
      (mensagens as string[] | undefined)?.[0] ?? 'Valor inválido.',
    ]),
  );
}

/** Os campos do formulário como texto (o que não veio fica vazio). */
export function valoresDoFormulario<const C extends readonly string[]>(formData: FormData, campos: C): Record<C[number], string> {
  return Object.fromEntries(campos.map((campo) => [campo, String(formData.get(campo) ?? '')])) as Record<C[number], string>;
}
