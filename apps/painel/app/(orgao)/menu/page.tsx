import { listarPaginasDoPainel, menuNoPainel, PAGINA_INICIAL } from '@portal/db';
import { menuPadrao, paginasProntas } from '@portal/db/menu';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CLASSE_LINK } from '@/components/ui';
import { podeEditarMenu } from '@/lib/orgao';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { EditorDoMenu } from './EditorDoMenu';

async function exigirQuemEditaOMenu() {
  const contexto = await exigirOrgaoAtivo();
  if (!podeEditarMenu(contexto.papel)) notFound();
  return contexto;
}

export async function generateMetadata(): Promise<Metadata> {
  await exigirQuemEditaOMenu();
  return { title: 'Menu do portal' };
}

/**
 * Menu do portal (Fase 8b): o menu do cabeçalho da vitrine, com páginas prontas, páginas
 * próprias e links para outros sites, em grupos que abrem uma lista. Só responsável e
 * administradores: salvar muda o portal na hora.
 */
export default async function MenuDoPortal() {
  const { orgaoId } = await exigirQuemEditaOMenu();
  const [dados, paginas] = await Promise.all([menuNoPainel(orgaoId), listarPaginasDoPainel(orgaoId)]);
  if (!dados) notFound();
  const padrao = menuPadrao(dados.template, dados.templateVersao);

  return (
    <>
      <h1 className="titulo-da-pagina">Menu do portal</h1>
      <p className="mt-2 max-w-3xl text-tinta-suave">
        O menu do cabeçalho do portal. Junte páginas em grupos (ex.: “Sobre a Câmara” com a história e a carta de serviços), que abrem
        uma lista ao clicar. O rodapé não muda: ele mantém os links obrigatórios. As páginas próprias são criadas em{' '}
        <Link href="/paginas" className={CLASSE_LINK}>
          Páginas
        </Link>
        .
      </p>
      <div className="mt-6">
        <EditorDoMenu
          menuSalvo={dados.menu ?? padrao}
          menuPadrao={padrao}
          ePadrao={dados.menu === null}
          paginasProntas={[...paginasProntas(dados.template, dados.templateVersao)]}
          paginasProprias={paginas
            .filter((pagina) => pagina.slug !== PAGINA_INICIAL)
            .map(({ id, titulo, slug, publicada }) => ({ id, titulo, slug, publicada }))}
        />
      </div>
    </>
  );
}
