import type { ModoDoModulo, ModulosDoOrgao, NomeDoModulo } from '@portal/db';
import { valoresDoFormulario } from './formulario';
import { enderecoWebValido } from './validacao';

export const NOMES_DOS_MODULOS: Record<NomeDoModulo, string> = { ouvidoria: 'Ouvidoria', esic: 'e-SIC' };

/** "a Ouvidoria", "o e-SIC": para as frases do formulário e dos erros. */
const COM_ARTIGO: Record<NomeDoModulo, string> = { ouvidoria: 'a Ouvidoria', esic: 'o e-SIC' };

/** Legenda e rótulo do link de cada módulo no formulário do Super Admin. */
export const ROTULOS_DOS_MODULOS: Record<NomeDoModulo, { legenda: string; link: string }> = {
  ouvidoria: { legenda: 'Ouvidoria', link: 'Link da Ouvidoria no outro sistema' },
  esic: { legenda: 'e-SIC', link: 'Link do e-SIC no outro sistema' },
};

export const OPCOES_DO_MODO: readonly { valor: ModoDoModulo; rotulo: string; descricao: string }[] = [
  {
    valor: 'NATIVO',
    rotulo: 'No portal',
    descricao: 'Formulário e consulta na vitrine, atendimento no painel e avisos por e-mail.',
  },
  {
    valor: 'EXTERNO',
    rotulo: 'Em outro sistema',
    descricao: 'O portal leva o cidadão ao sistema que a Câmara já usa (ex.: Fala.BR).',
  },
];

const CAMPOS = ['ouvidoria', 'ouvidoriaLink', 'esic', 'esicLink'] as const;

export type LeituraDosModulos =
  | { ok: true; modulos: ModulosDoOrgao }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/**
 * Módulos escolhidos no Super Admin. No modo externo, o link é obrigatório, completo e
 * https (o banco também confere); no portal, o link anterior é descartado.
 */
export function lerModulos(formData: FormData): LeituraDosModulos {
  const valores = valoresDoFormulario(formData, CAMPOS);
  const erros: Record<string, string> = {};
  const modulos = {} as ModulosDoOrgao;
  for (const nome of ['ouvidoria', 'esic'] as const) {
    const modo = valores[nome];
    const link = valores[`${nome}Link`].trim();
    if (modo !== 'NATIVO' && modo !== 'EXTERNO') {
      erros[nome] = `Escolha onde ${COM_ARTIGO[nome]} funciona.`;
    } else if (modo === 'EXTERNO' && !enderecoWebValido(link, true)) {
      erros[`${nome}Link`] = 'Informe o endereço completo do outro sistema, começando por https://.';
    } else {
      modulos[nome] = { modo, link: modo === 'EXTERNO' ? new URL(link).toString() : null };
    }
  }
  return Object.keys(erros).length > 0 ? { ok: false, erros, valores } : { ok: true, modulos };
}

/** Para o histórico e as telas: "Ouvidoria em outro sistema (falabr.cgu.gov.br)". */
export function descreverModulo(nome: NomeDoModulo, modulo: { modo: ModoDoModulo; link: string | null }): string {
  if (modulo.modo === 'NATIVO' || !modulo.link) return `${NOMES_DOS_MODULOS[nome]} no portal`;
  return `${NOMES_DOS_MODULOS[nome]} em outro sistema (${new URL(modulo.link).host})`;
}
