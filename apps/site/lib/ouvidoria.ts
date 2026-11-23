import type { DadosDaManifestacao, TipoManifestacao } from '@portal/db';
import { z } from 'zod';
import { emailValido, primeiroErroPorCampo, valoresDoFormulario } from './formulario';

export const CAMPOS_DA_MANIFESTACAO = ['tipo', 'anonima', 'nome', 'email', 'telefone', 'assunto', 'mensagem', 'ciente'] as const;

const TIPOS = ['RECLAMACAO', 'DENUNCIA', 'SUGESTAO', 'ELOGIO', 'SOLICITACAO'] as const satisfies readonly TipoManifestacao[];

const esquema = z.object({
  tipo: z.enum(TIPOS, { error: 'Escolha o tipo da manifestação.' }),
  anonima: z.string(),
  nome: z.string().trim().max(120, { error: 'O nome pode ter até 120 caracteres.' }),
  email: z.string().trim().toLowerCase().max(180, { error: 'O e-mail pode ter até 180 caracteres.' }),
  telefone: z.string().trim().max(40, { error: 'O telefone pode ter até 40 caracteres.' }),
  assunto: z
    .string()
    .trim()
    .min(5, { error: 'Escreva o assunto, com pelo menos 5 caracteres.' })
    .max(160, { error: 'O assunto pode ter até 160 caracteres.' }),
  mensagem: z
    .string()
    .trim()
    .min(20, { error: 'Conte o que aconteceu com um pouco mais de detalhe (pelo menos 20 caracteres).' })
    .max(10_000, { error: 'A mensagem pode ter até 10 mil caracteres.' }),
  ciente: z.literal('on', { error: 'Marque que leu o aviso de privacidade.' }),
});

export type LeituraDaManifestacao =
  | { ok: true; dados: Omit<DadosDaManifestacao, 'ip'>; valores: Record<string, string> }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/**
 * Lê e valida o formulário. Identificada, pede nome e e-mail (o canal da resposta);
 * anônima, ignora a identificação (Lei 13.460, art. 10: a identificação não pode
 * inviabilizar a manifestação).
 */
export function lerFormularioDeManifestacao(formData: FormData): LeituraDaManifestacao {
  const lidos = valoresDoFormulario(formData, CAMPOS_DA_MANIFESTACAO);
  const resultado = esquema.safeParse(lidos);
  const erros = resultado.success ? {} : primeiroErroPorCampo(resultado.error);
  const anonima = lidos.anonima === 'on';

  if (!anonima) {
    const nome = lidos.nome.trim();
    const email = lidos.email.trim().toLowerCase();
    if (!erros.nome && nome.length < 3) erros.nome = 'Escreva o seu nome, ou marque a opção de não se identificar.';
    if (!erros.email && !emailValido(email)) {
      erros.email = email ? 'E-mail inválido.' : 'Escreva o seu e-mail, ou marque a opção de não se identificar.';
    }
  }
  if (!resultado.success || Object.keys(erros).length > 0) return { ok: false, erros, valores: lidos };

  const campos = resultado.data;
  return {
    ok: true,
    valores: lidos,
    dados: {
      tipo: campos.tipo,
      anonima,
      nome: anonima ? null : campos.nome,
      email: anonima ? null : campos.email,
      telefone: anonima ? null : campos.telefone || null,
      assunto: campos.assunto.replace(/\s+/g, ' '),
      mensagem: campos.mensagem,
    },
  };
}
