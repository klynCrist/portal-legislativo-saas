import { enderecoDoArquivo } from '@portal/arquivos';
import type { ResumoDaImagem } from '@portal/db';
import { srcSetDaImagem } from './ImagemDoArquivo';

function iniciais(nome: string): string {
  const partes = nome.split(/\s+/).filter(Boolean);
  return `${partes[0]?.charAt(0) ?? ''}${partes.length > 1 ? (partes.at(-1)?.charAt(0) ?? '') : ''}`.toUpperCase();
}

interface FotoOuIniciaisProps {
  nome: string;
  /** Foto enviada pelo painel: tem precedência sobre `url` (conteúdo migrado). */
  foto?: ResumoDaImagem | null;
  url: string | null;
  /** Lado em px com a fonte padrão. Vira rem: cresce com a fonte e as iniciais não vazam do círculo. */
  tamanho?: number;
  /** Foto do topo da página: carrega logo, sem esperar a rolagem. */
  prioridade?: boolean;
}

/**
 * Foto da pessoa, ou as iniciais enquanto não houver. Decorativa: o nome sempre
 * aparece ao lado. Quadrada e recortada (a foto enviada pode ser retrato ou paisagem).
 */
export function FotoOuIniciais({ nome, foto = null, url, tamanho = 96, prioridade = false }: FotoOuIniciaisProps) {
  const lado = `${tamanho / 16}rem`;
  const caixa = { width: lado, height: lado };
  const imagem = 'shrink-0 rounded-full bg-papel object-cover ring-1 ring-black/5';
  if (foto) {
    const srcSet = srcSetDaImagem(foto);
    return (
      // biome-ignore lint/performance/noImgElement: as versões reduzidas já são geradas no envio (packages/arquivos).
      <img
        src={enderecoDoArquivo(foto)}
        srcSet={srcSet || undefined}
        sizes={srcSet ? `${tamanho}px` : undefined}
        alt=""
        width={tamanho}
        height={tamanho}
        style={caixa}
        loading={prioridade ? 'eager' : 'lazy'}
        decoding="async"
        className={imagem}
      />
    );
  }
  if (url) {
    return (
      // biome-ignore lint/performance/noImgElement: foto do conteúdo migrado, em outro site.
      <img src={url} alt="" width={tamanho} height={tamanho} style={caixa} className={imagem} />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...caixa, fontSize: `${(tamanho * 0.36) / 16}rem` }}
      className="a11y-hc-fundo inline-flex shrink-0 items-center justify-center rounded-full bg-primaria font-serif font-semibold text-primaria-texto"
    >
      {iniciais(nome)}
    </span>
  );
}
