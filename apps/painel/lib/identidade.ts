/**
 * Identidade e tema do órgão no Super Admin (Fase 6d): leitura das cores do formulário e
 * o resumo do tema que a vitrine vai usar (as mesmas funções de @portal/ui), para a
 * prévia e a conferência ao salvar. Sem código de servidor: a prévia usa no navegador.
 */
import { CONTRASTE_MINIMO, contraste, PAPEL, primariaForte, TEMA_PADRAO, temaAcessivel } from '@portal/ui';

export const CORES_PADRAO = TEMA_PADRAO;

export interface ResumoDoTema {
  primaria: string;
  textoSobrePrimaria: string;
  /** Primária dos textos e links sobre o fundo claro (às vezes mais escura que a escolhida). */
  forte: string;
  destaque: string;
  textoSobreDestaque: string;
  contrastes: { sobrePrimaria: number; forteNoFundoClaro: number; sobreDestaque: number };
  /** Todas as combinações com 4,5:1 ou mais (o tema ajusta o texto para isso). */
  passa: boolean;
}

/** O tema como o cidadão vai ver, com as razões de contraste de cada combinação. */
export function resumoDoTema(primaria: string, destaque: string): ResumoDoTema {
  const tema = temaAcessivel(primaria, destaque);
  const forte = primariaForte(tema);
  const contrastes = {
    sobrePrimaria: contraste(tema.primaria, tema.textoSobrePrimaria),
    forteNoFundoClaro: Math.min(contraste(forte, PAPEL), contraste(forte, '#ffffff')),
    sobreDestaque: contraste(tema.destaque, tema.textoSobreDestaque),
  };
  return {
    primaria: tema.primaria,
    textoSobrePrimaria: tema.textoSobrePrimaria,
    forte,
    destaque: tema.destaque,
    textoSobreDestaque: tema.textoSobreDestaque,
    contrastes,
    passa: Object.values(contrastes).every((valor) => valor >= CONTRASTE_MINIMO),
  };
}

/** "7,1:1". */
export function razaoDeContraste(valor: number): string {
  return `${(Math.floor(valor * 10) / 10).toFixed(1).replace('.', ',')}:1`;
}

const COR = /^#[0-9a-f]{6}$/;

export type LeituraDasCores =
  | { ok: true; corPrimaria: string; corDestaque: string }
  | { ok: false; erros: Record<string, string>; valores: Record<string, string> };

/** As duas cores do formulário, em "#rrggbb" minúsculo. */
export function lerCores(formData: FormData): LeituraDasCores {
  const corPrimaria = String(formData.get('corPrimaria') ?? '').trim().toLowerCase();
  const corDestaque = String(formData.get('corDestaque') ?? '').trim().toLowerCase();
  const erros: Record<string, string> = {};
  if (!COR.test(corPrimaria)) erros.corPrimaria = 'Escolha a cor primária (formato #rrggbb).';
  if (!COR.test(corDestaque)) erros.corDestaque = 'Escolha a cor de destaque (formato #rrggbb).';
  if (Object.keys(erros).length > 0) return { ok: false, erros, valores: { corPrimaria, corDestaque } };
  return { ok: true, corPrimaria, corDestaque };
}
