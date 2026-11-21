import type { SituacaoDaNoticia } from '@portal/db';
import { Etiqueta } from '@/components/ui';
import { rotuloDaSituacao } from '@/lib/noticias';

const TOM = { rascunho: 'cinza', publicada: 'verde', agendada: 'azul', arquivada: 'ambar' } as const;

export function EtiquetaDaSituacao({ situacao }: { situacao: SituacaoDaNoticia }) {
  return <Etiqueta tom={TOM[situacao]}>{rotuloDaSituacao(situacao)}</Etiqueta>;
}
