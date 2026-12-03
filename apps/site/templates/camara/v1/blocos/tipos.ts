import type { PropsDoBloco, TipoDeBloco } from '@portal/blocos';
import type { OrgaoDaVitrine } from '@/lib/orgao';

/** O que cada bloco recebe da página: o órgão, as propriedades conferidas e a margem de cima. */
export interface PropsDoComponente<T extends TipoDeBloco> {
  orgao: OrgaoDaVitrine;
  /** Para montar os `id` dos títulos: dois blocos iguais na página não repetem `id`. */
  id: string;
  props: PropsDoBloco<T>;
  /** Margem de cima, que a página decide pela posição do bloco. Bloco vazio não desenha nada. */
  classe: string;
}
