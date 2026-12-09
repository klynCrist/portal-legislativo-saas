import { htmlDosBlocos, lerTextoRico, textoDosBlocos } from '@portal/ui/texto-rico';
import { z } from 'zod';

interface OpcoesDoTextoRico {
  /** Limite em caracteres do texto, sem contar a formatação. */
  maximo: number;
  /** Começo da mensagem de limite (ex.: "O texto", "A biografia"). */
  nome: string;
  /** Mensagem quando fica vazio; sem ela, o campo é opcional. */
  obrigatorio?: string;
}

/**
 * Campo de texto rico (editor do painel): grava o HTML limpo, só com o que a vitrine
 * desenha. O limite e o "vazio" contam o texto sem a formatação.
 */
export function campoDeTextoRico({ maximo, nome, obrigatorio }: OpcoesDoTextoRico) {
  return z
    .string()
    // HTML enorme nem chega a ser lido: a formatação não passa de algumas vezes o texto.
    .max(maximo * 8, { error: `${nome} passou do limite de ${maximo.toLocaleString('pt-BR')} caracteres.` })
    .transform((valor, contexto) => {
      const blocos = lerTextoRico(valor);
      const texto = textoDosBlocos(blocos);
      if (!texto && obrigatorio) {
        contexto.addIssue({ code: 'custom', message: obrigatorio });
        return z.NEVER;
      }
      if (texto.length > maximo) {
        contexto.addIssue({ code: 'custom', message: `${nome} passou do limite de ${maximo.toLocaleString('pt-BR')} caracteres.` });
        return z.NEVER;
      }
      return htmlDosBlocos(blocos);
    });
}
