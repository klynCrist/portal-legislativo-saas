import { type DadosDeContatoDoOrgao, REDES_OFICIAIS, type RedeOficial, type RedesDoOrgao } from '@portal/db';
import { z } from 'zod';
import { primeiroErroPorCampo, valoresDoFormulario } from './formulario';
import { campoDeTextoRico } from './texto-rico';
import { emailValido, enderecoWebValido, telefoneValido } from './validacao';

export const CAMPOS_DO_ORGAO = [
  'email',
  'telefone',
  'endereco',
  'horarioAtendimento',
  'sessoesOrdinarias',
  'textoSobre',
  ...REDES_OFICIAIS,
  'encarregadoNome',
  'encarregadoEmail',
] as const;

/** Cada rede só aceita endereço do próprio site: evita o link do Instagram no campo do Facebook. */
const REDES: Record<RedeOficial, { rotulo: string; dominios: string[]; exemplo: string }> = {
  facebook: { rotulo: 'Facebook', dominios: ['facebook.com', 'fb.com', 'fb.me'], exemplo: 'https://www.facebook.com/camaramunicipal' },
  instagram: { rotulo: 'Instagram', dominios: ['instagram.com'], exemplo: 'https://www.instagram.com/camaramunicipal' },
  youtube: { rotulo: 'YouTube', dominios: ['youtube.com', 'youtu.be'], exemplo: 'https://www.youtube.com/@camaramunicipal' },
  x: { rotulo: 'X (Twitter)', dominios: ['x.com', 'twitter.com'], exemplo: 'https://x.com/camaramunicipal' },
};

/** Para o formulário (cliente): nome do campo, rótulo e exemplo de cada rede, na ordem da vitrine. */
export const REDES_DO_FORMULARIO = REDES_OFICIAIS.map((rede) => ({ campo: rede, rotulo: REDES[rede].rotulo, exemplo: REDES[rede].exemplo }));

function enderecoDaRede(valor: string, rede: RedeOficial): boolean {
  if (!enderecoWebValido(valor, true)) return false;
  const host = new URL(valor).hostname.toLowerCase();
  return REDES[rede].dominios.some((dominio) => host === dominio || host.endsWith(`.${dominio}`));
}

const textoOpcional = (maximo: number, nome: string) =>
  z.string().trim().max(maximo, { error: `${nome} pode ter até ${maximo.toLocaleString('pt-BR')} caracteres.` });

const campoDeRede = (rede: RedeOficial) =>
  z
    .string()
    .trim()
    .max(300, { error: 'O endereço pode ter até 300 caracteres.' })
    .refine((valor) => valor === '' || enderecoDaRede(valor, rede), {
      error: `Use o endereço completo da página no ${REDES[rede].rotulo}, começando com https://`,
    });

const emailOpcional = z
  .string()
  .trim()
  .max(120, { error: 'O e-mail pode ter até 120 caracteres.' })
  .refine((valor) => valor === '' || emailValido(valor), { error: 'E-mail inválido.' });

const esquema = z.object({
  email: emailOpcional,
  telefone: z
    .string()
    .trim()
    .max(40, { error: 'O telefone pode ter até 40 caracteres.' })
    .refine((valor) => valor === '' || telefoneValido(valor), { error: 'Use o telefone com DDD, ex.: (65) 3000-0001.' }),
  endereco: textoOpcional(300, 'O endereço'),
  horarioAtendimento: textoOpcional(200, 'O horário'),
  sessoesOrdinarias: textoOpcional(200, 'O texto das sessões'),
  textoSobre: campoDeTextoRico({ maximo: 10_000, nome: 'O texto' }),
  facebook: campoDeRede('facebook'),
  instagram: campoDeRede('instagram'),
  youtube: campoDeRede('youtube'),
  x: campoDeRede('x'),
  encarregadoNome: textoOpcional(120, 'O nome'),
  encarregadoEmail: emailOpcional,
});

export type LeituraDoOrgao =
  | { ok: true; dados: DadosDeContatoDoOrgao }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/** Lê e valida o formulário dos dados do órgão. Campo vazio apaga o dado no portal. */
export function lerFormularioDoOrgao(formData: FormData): LeituraDoOrgao {
  const valores = valoresDoFormulario(formData, CAMPOS_DO_ORGAO);
  const resultado = esquema.safeParse(valores);
  if (!resultado.success) return { ok: false, erros: primeiroErroPorCampo(resultado.error), valores };
  const campos = resultado.data;

  const redes: RedesDoOrgao = {};
  for (const rede of REDES_OFICIAIS) {
    if (campos[rede]) redes[rede] = campos[rede];
  }

  return {
    ok: true,
    dados: {
      email: campos.email || null,
      telefone: campos.telefone || null,
      endereco: campos.endereco || null,
      horarioAtendimento: campos.horarioAtendimento || null,
      sessoesOrdinarias: campos.sessoesOrdinarias || null,
      textoSobre: campos.textoSobre || null,
      redes: Object.keys(redes).length > 0 ? redes : null,
      encarregadoNome: campos.encarregadoNome || null,
      encarregadoEmail: campos.encarregadoEmail || null,
    },
  };
}
