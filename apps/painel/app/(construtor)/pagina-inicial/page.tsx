import { listarVersoesDaPagina, PAGINA_INICIAL, paginaNoConstrutor } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { dadosParaOConstrutor } from '@/lib/construtor/dados';
import { obterMarcaDoOrgao, podeEditarPagina, podePublicarPagina } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { Construtor } from '../_construtor/Construtor';

export const metadata: Metadata = { title: 'Página inicial' };

/**
 * Construtor da página inicial (Fase 6b), em tela cheia, fora da navegação do painel.
 * A equipe edita o rascunho; responsável e administradores publicam. As páginas próprias
 * (Fase 8a) usam o mesmo construtor, em /paginas/{endereço}.
 */
export default async function PaginaInicial() {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarPagina(papel)) notFound();

  const [marca, pagina, versoes] = await Promise.all([
    obterMarcaDoOrgao(orgaoId),
    paginaNoConstrutor(orgaoId, PAGINA_INICIAL),
    listarVersoesDaPagina(orgaoId, PAGINA_INICIAL),
  ]);
  if (!marca || !pagina) notFound();

  return (
    <Construtor
      // Publicar, descartar ou restaurar muda o que o construtor abre: ele recomeça com os dados novos.
      // A data de atualização entra porque o rascunho criado e descartado na mesma visita
      // deixaria as outras duas iguais às de antes, e a tela não recomeçaria.
      key={`${pagina.publicadaEm?.getTime() ?? 0}-${pagina.rascunhoEm?.getTime() ?? 0}-${pagina.atualizadaEm?.getTime() ?? 0}`}
      slug={PAGINA_INICIAL}
      tipoDaPagina="inicial"
      tituloDaPagina="Página inicial"
      noAr
      dadosIniciais={dadosParaOConstrutor(pagina)}
      rascunho={pagina.rascunhoEm ? { em: pagina.rascunhoEm.toISOString(), por: pagina.rascunhoPor } : null}
      publicadaEm={pagina.publicadaEm?.toISOString() ?? null}
      podePublicar={podePublicarPagina(papel)}
      enderecoDaPrevia={enderecoNaVitrine(marca.slug, '/previa')}
      enderecoDaVitrine={enderecoNaVitrine(marca.slug)}
      nomeDoOrgao={marca.nomeOficial}
      fuso={fusoDaUf(marca.uf)}
      versoes={versoes.map((versao) => ({ ...versao, publicadaEm: versao.publicadaEm.toISOString() }))}
    />
  );
}
