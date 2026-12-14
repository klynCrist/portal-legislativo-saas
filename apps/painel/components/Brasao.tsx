import { Icone } from '@portal/ui';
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
    return (
      // biome-ignore lint/performance/noImgElement: URL cadastrada no Super Admin, de qualquer host; o upload próprio com next/image vem com a mídia.
      <img
        src={marca.brasaoUrl}
        alt=""
        width={tamanho}
        height={tamanho}
        className="shrink-0 rounded-lg bg-white object-contain p-0.5 ring-1 ring-linha"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho }}
      className="inline-flex shrink-0 items-center justify-center rounded-lg bg-marca-suave text-xs font-bold tracking-wide text-marca ring-1 ring-blue-100 ring-inset"
    >
      {iniciais(marca.nomeOficial)}
    </span>
  );
}

/** Marca de uma área sem órgão (Super Admin, conta): o ícone num quadrado da cor do painel. */
export function MarcaDaArea({ icone = 'camara', tamanho = 36 }: { icone?: 'camara' | 'escudo'; tamanho?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho }}
      className="inline-flex shrink-0 items-center justify-center rounded-lg bg-marca text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18)]"
    >
      <Icone nome={icone} className="size-5" />
    </span>
  );
}
