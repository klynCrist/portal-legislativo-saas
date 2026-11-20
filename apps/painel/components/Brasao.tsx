import type { MarcaDoOrgao } from '@/lib/orgao';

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
export function Brasao({ marca, tamanho = 40 }: { marca: MarcaDoOrgao; tamanho?: number }) {
  if (marca.brasaoUrl) {
    // biome-ignore lint/performance/noImgElement: URL cadastrada no Super Admin, de qualquer host; o upload próprio com next/image vem com a mídia.
    return <img src={marca.brasaoUrl} alt="" width={tamanho} height={tamanho} className="rounded" />;
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-blue-800 text-sm font-semibold text-white"
    >
      {iniciais(marca.nomeOficial)}
    </span>
  );
}
