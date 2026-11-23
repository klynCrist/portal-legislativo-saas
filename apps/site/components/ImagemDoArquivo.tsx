import { enderecoDoArquivo } from '@portal/arquivos';
import type { ResumoDaImagem } from '@portal/db';

interface ImagemDoArquivoProps {
  imagem: ResumoDaImagem;
  alt: string;
  /** Largura em que a imagem aparece, para o navegador escolher a versão certa. */
  sizes: string;
  className?: string;
  /** Imagem do topo da página: carrega logo, sem esperar a rolagem. */
  prioridade?: boolean;
}

/** As versões reduzidas e o original, para o `srcset` (vazio se não houver larguras). */
export function srcSetDaImagem(imagem: ResumoDaImagem): string {
  return [
    ...imagem.variantes.map((largura) => `${enderecoDoArquivo(imagem, largura)} ${largura}w`),
    ...(imagem.largura ? [`${enderecoDoArquivo(imagem)} ${imagem.largura}w`] : []),
  ].join(', ');
}

/**
 * Imagem enviada pelo painel, com as versões reduzidas no `srcset`: o celular baixa
 * a de 480 px, não a de 2400. Largura e altura evitam o "pulo" da página ao carregar.
 */
export function ImagemDoArquivo({ imagem, alt, sizes, className, prioridade = false }: ImagemDoArquivoProps) {
  const srcSet = srcSetDaImagem(imagem);

  return (
    // biome-ignore lint/performance/noImgElement: as versões reduzidas já são geradas no envio (packages/arquivos); o next/image refaria esse trabalho.
    <img
      src={enderecoDoArquivo(imagem)}
      srcSet={srcSet || undefined}
      sizes={srcSet ? sizes : undefined}
      width={imagem.largura ?? undefined}
      height={imagem.altura ?? undefined}
      alt={alt}
      loading={prioridade ? 'eager' : 'lazy'}
      decoding="async"
      className={className}
    />
  );
}
