import { tituloDaPagina } from '@portal/blocos';
import { listarVersoesDaPagina, PAGINA_INICIAL, paginaNoConstrutor, problemaDoEnderecoDaPagina } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { dadosParaOConstrutor } from '@/lib/construtor/dados';
import { obterMarcaDoOrgao, podeEditarPagina, podePublicarPagina } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { Construtor } from '../../_construtor/Construtor';

interface PaginaProps {
  params: Promise<{ endereco: string }>;
}

/** A página própria do órgão da sessão, ou 404 (endereço fora do formato, de outro órgão ou que não existe). */
async function carregar(endereco: string) {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeEditarPagina(papel) || problemaDoEnderecoDaPagina(endereco)) notFound();
  const pagina = await paginaNoConstrutor(orgaoId, endereco);
  if (!pagina) notFound();
  return { orgaoId, papel, pagina };
}

export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const { endereco } = await params;
  if (endereco === PAGINA_INICIAL) {
    await exigirOrgaoAtivo();
    return { title: 'Página inicial' };
  }
  const { pagina } = await carregar(endereco);
  return { title: pagina.titulo };
}

/**
 * Construtor de uma página própria (Fase 8a): o mesmo da página inicial, com o título da
 * página na raiz e sem a abertura. A equipe edita o rascunho; responsável e administradores
 * publicam, o que põe a página no ar em /{endereço} na vitrine.
 */
export default async function PaginaPropria({ params }: PaginaProps) {
  const { endereco } = await params;
  if (endereco === PAGINA_INICIAL) redirect('/pagina-inicial');
  const { orgaoId, papel, pagina } = await carregar(endereco);

  const [marca, versoes] = await Promise.all([obterMarcaDoOrgao(orgaoId), listarVersoesDaPagina(orgaoId, endereco)]);
  if (!marca) notFound();
  const dados = dadosParaOConstrutor(pagina, 'propria');

  return (
    <Construtor
      key={`${pagina.publicadaEm?.getTime() ?? 0}-${pagina.rascunhoEm?.getTime() ?? 0}-${pagina.atualizadaEm?.getTime() ?? 0}`}
      slug={endereco}
      tipoDaPagina="propria"
      tituloDaPagina={tituloDaPagina(dados) || pagina.titulo}
      noAr={pagina.publicada}
      dadosIniciais={dados}
      rascunho={pagina.rascunhoEm ? { em: pagina.rascunhoEm.toISOString(), por: pagina.rascunhoPor } : null}
      publicadaEm={pagina.publicadaEm?.toISOString() ?? null}
      podePublicar={podePublicarPagina(papel)}
      enderecoDaPrevia={enderecoNaVitrine(marca.slug, '/previa')}
      // Fora do ar, o endereço na vitrine dá 404: o botão só aparece com a página no ar.
      enderecoDaVitrine={pagina.publicada ? enderecoNaVitrine(marca.slug, `/${endereco}`) : null}
      nomeDoOrgao={marca.nomeOficial}
      fuso={fusoDaUf(marca.uf)}
      versoes={versoes.map((versao) => ({ ...versao, publicadaEm: versao.publicadaEm.toISOString() }))}
    />
  );
}
