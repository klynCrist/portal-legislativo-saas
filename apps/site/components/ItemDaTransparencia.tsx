import type { ItemDeTransparencia } from '@portal/db';
import { linkDoArquivo } from '@/lib/arquivos';
import { dataCivil } from '@/lib/datas';
import { Icone } from './Icone';

/** "Balanço geral – Exercício de 2025"; sem repetir o período que o título já diz ("Concurso Público 2024"). */
function tituloComReferencia({ titulo, referencia }: ItemDeTransparencia): string {
  return referencia && !titulo.toLowerCase().includes(referencia.toLowerCase()) ? `${titulo} – ${referencia}` : titulo;
}

/**
 * Item da transparência: o link (PDF enviado, arquivo hospedado fora ou página de outro
 * sistema), com o formato e o tamanho do arquivo (eMAG), a descrição e a data de publicação.
 */
export function ItemDaTransparencia({ item }: { item: ItemDeTransparencia }) {
  const link = linkDoArquivo(item.arquivo, item);
  const titulo = tituloComReferencia(item);
  const detalhes = [item.data ? `Publicado em ${dataCivil(item.data)}` : null, link?.site ? `Site externo: ${link.site}` : null].filter(
    Boolean,
  );

  return (
    <div className="flex gap-3">
      <Icone nome={link?.site ? 'externo' : link ? 'download' : 'documento'} className="mt-1 size-5 text-tinta-fraca" />
      <div className="min-w-0">
        {link ? (
          <a href={link.href} className="link font-semibold">
            {titulo}
            {link.site ? <span className="sr-only"> (site externo)</span> : null}
          </a>
        ) : (
          <span className="font-semibold text-tinta">{titulo}</span>
        )}
        {link?.descricao ? <span className="text-sm text-tinta-fraca"> ({link.descricao})</span> : null}
        {item.descricao ? <p className="mt-1 text-tinta-suave">{item.descricao}</p> : null}
        {detalhes.length > 0 ? <p className="mt-1 text-sm text-tinta-fraca">{detalhes.join(' · ')}</p> : null}
      </div>
    </div>
  );
}
