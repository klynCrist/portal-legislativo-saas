const PALAVRAS_IGNORADAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

function iniciais(nome: string): string {
  return nome
    .split(/\s+/)
    .filter((palavra) => palavra && !PALAVRAS_IGNORADAS.has(palavra.toLowerCase()))
    .slice(0, 3)
    .map((palavra) => palavra.charAt(0).toUpperCase())
    .join('');
}

interface BrasaoProps {
  nome: string;
  url: string | null;
  /** Lado em px com a fonte padrão. Vira rem: o brasão cresce junto com a fonte e as iniciais não vazam. */
  tamanho?: number;
  /** Sobre a faixa da primária (rodapé): as cores do selo se invertem e a imagem ganha fundo branco. */
  invertido?: boolean;
}

/** Brasão do órgão, ou as iniciais enquanto não houver imagem. Decorativo: o nome sempre aparece ao lado. */
export function Brasao({ nome, url, tamanho = 56, invertido = false }: BrasaoProps) {
  const lado = `${tamanho / 16}rem`;
  if (url) {
    return (
      // biome-ignore lint/performance/noImgElement: URL cadastrada no Super Admin, de qualquer host; o upload próprio com next/image vem com a mídia.
      <img
        src={url}
        alt=""
        width={tamanho}
        height={tamanho}
        style={{ width: lado, height: lado }}
        className={`shrink-0 object-contain ${invertido ? 'rounded-xl bg-white p-1' : ''}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: lado, height: lado, fontSize: `${(tamanho * 0.3) / 16}rem` }}
      className={`a11y-hc-fundo inline-flex shrink-0 items-center justify-center rounded-full font-serif font-semibold tracking-wide ${
        invertido ? 'bg-primaria-texto text-primaria' : 'bg-primaria text-primaria-texto'
      }`}
    >
      {iniciais(nome)}
    </span>
  );
}
