/** Fundo com a cor da Câmara: lisa, em gradiente ou em gradiente com os arcos do plenário. */
export type FundoComACor = 'solido' | 'gradiente' | 'padrao';

/**
 * Fundo das faixas e cartões com a cor da Câmara (abertura, números, banner sem imagem,
 * notícia principal sem foto), atrás do conteúdo (`-z-10`: o pai precisa de `isolate`).
 * Fica fora do leitor de tela; no alto contraste, vira o preto sólido do modo. A posição
 * e o recorte (curva, cantos) vêm em `className`.
 */
export function FundoDaFaixa({ fundo, className = '' }: { fundo: FundoComACor; className?: string }) {
  return (
    <div aria-hidden="true" className={`a11y-hc-fundo absolute -z-10 bg-primaria ${fundo === 'solido' ? '' : 'fundo-gradiente'} ${className}`}>
      {fundo === 'padrao' ? <div className="padrao-plenario" /> : null}
    </div>
  );
}
