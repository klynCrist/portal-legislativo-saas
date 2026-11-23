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

/**
 * Os campos do formulário como texto (o que não veio fica vazio). O navegador envia
 * as quebras de linha das áreas de texto como CRLF; aqui viram LF, como no resto do
 * banco. Sem isso, salvar sem mudar nada contaria como alteração no histórico.
 */
export function valoresDoFormulario<const C extends readonly string[]>(formData: FormData, campos: C): Record<C[number], string> {
  return Object.fromEntries(
    campos.map((campo) => [campo, String(formData.get(campo) ?? '').replace(/\r\n?/g, '\n')]),
  ) as Record<C[number], string>;
}
