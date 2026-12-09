import { BLOCOS_CAMARA_V1, camposDeTextoRico, type DadosDaPagina, type TipoDeBloco } from '@portal/blocos';
import { limparTextoRico } from '@portal/ui/texto-rico';

/**
 * A página que vai ser publicada com o HTML de cada texto rico limpo: fica gravado só o
 * que a vitrine desenha (a vitrine lê com a mesma lista do que é permitido, de todo modo).
 */
export function limparTextosRicos(pagina: DadosDaPagina): DadosDaPagina {
  return {
    ...pagina,
    content: pagina.content.map((bloco) => {
      const campos = bloco.type in BLOCOS_CAMARA_V1 ? camposDeTextoRico(bloco.type as TipoDeBloco) : [];
      if (campos.length === 0) return bloco;
      const props = { ...bloco.props };
      for (const campo of campos) {
        const valor = props[campo];
        if (typeof valor === 'string') props[campo] = limparTextoRico(valor);
      }
      return { ...bloco, props };
    }),
  };
}
