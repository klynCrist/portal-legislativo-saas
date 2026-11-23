import { z } from 'zod';

/** Os campos como texto (o que não veio fica vazio); o CRLF que o navegador manda nas áreas de texto vira LF. */
export function valoresDoFormulario<const C extends readonly string[]>(formData: FormData, campos: C): Record<C[number], string> {
  return Object.fromEntries(
    campos.map((campo) => [campo, String(formData.get(campo) ?? '').replace(/\r\n?/g, '\n')]),
  ) as Record<C[number], string>;
}

/** A primeira mensagem de erro de cada campo. */
export function primeiroErroPorCampo(erro: z.ZodError): Record<string, string> {
  return Object.fromEntries(
    Object.entries(z.flattenError(erro).fieldErrors).map(([campo, mensagens]) => [campo, (mensagens as string[])[0] ?? 'Valor inválido.']),
  );
}

export function emailValido(valor: string): boolean {
  return z.email().safeParse(valor).success;
}
