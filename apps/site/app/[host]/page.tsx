import { blocosDaPaginaInicial } from '@portal/blocos';
import { PAGINA_INICIAL, paginaPublicada } from '@portal/db';
import { exigirOrgao } from '@/lib/orgao';
import { PaginaDeBlocos } from '@/templates/camara/v1/blocos/PaginaDeBlocos';

interface PaginaProps {
  params: Promise<{ host: string }>;
}

/**
 * Página inicial montada com blocos (Fase 6): a publicada do órgão ou, enquanto ele não
 * tem a sua, a padrão do template. O construtor do painel edita esses blocos.
 */
export default async function Inicio({ params }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const pagina = await paginaPublicada(orgao.id, PAGINA_INICIAL);
  const blocos = blocosDaPaginaInicial(
    pagina?.publicado,
    pagina?.template ?? orgao.template,
    pagina?.templateVersao ?? orgao.templateVersao,
  );
  return <PaginaDeBlocos blocos={blocos} orgao={orgao} />;
}
