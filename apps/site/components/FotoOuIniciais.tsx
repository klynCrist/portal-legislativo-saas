function iniciais(nome: string): string {
  const partes = nome.split(/\s+/).filter(Boolean);
  return `${partes[0]?.charAt(0) ?? ''}${partes.length > 1 ? (partes.at(-1)?.charAt(0) ?? '') : ''}`.toUpperCase();
}

/** Foto da pessoa, ou as iniciais enquanto não houver. Decorativa: o nome sempre aparece ao lado. */
export function FotoOuIniciais({ nome, url, tamanho = 96 }: { nome: string; url: string | null; tamanho?: number }) {
  if (url) {
    return (
      // biome-ignore lint/performance/noImgElement: foto cadastrada por URL; o upload próprio com next/image vem com a mídia.
      <img src={url} alt="" width={tamanho} height={tamanho} className="shrink-0 rounded-full object-cover" />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho }}
      className="a11y-hc-fundo inline-flex shrink-0 items-center justify-center rounded-full bg-primaria text-2xl font-bold text-primaria-texto"
    >
      {iniciais(nome)}
    </span>
  );
}
