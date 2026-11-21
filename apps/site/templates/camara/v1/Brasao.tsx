const PALAVRAS_IGNORADAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

function iniciais(nome: string): string {
  return nome
    .split(/\s+/)
    .filter((palavra) => palavra && !PALAVRAS_IGNORADAS.has(palavra.toLowerCase()))
    .slice(0, 3)
    .map((palavra) => palavra.charAt(0).toUpperCase())
    .join('');
}

/** Brasão do órgão, ou as iniciais enquanto não houver imagem. Decorativo: o nome sempre aparece ao lado. */
export function Brasao({ nome, url, tamanho = 56 }: { nome: string; url: string | null; tamanho?: number }) {
  if (url) {
    // biome-ignore lint/performance/noImgElement: URL cadastrada no Super Admin, de qualquer host; o upload próprio com next/image vem com a mídia.
    return <img src={url} alt="" width={tamanho} height={tamanho} className="shrink-0" />;
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho }}
      className="a11y-hc-fundo inline-flex shrink-0 items-center justify-center rounded-full bg-primaria text-lg font-bold text-primaria-texto"
    >
      {iniciais(nome)}
    </span>
  );
}
