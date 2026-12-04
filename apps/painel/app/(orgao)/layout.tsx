import { obterPrisma } from '@portal/db';
import type { ReactNode } from 'react';
import { Cabecalho } from '@/components/Cabecalho';
import { NavegacaoDoPainel } from '@/components/NavegacaoDoPainel';
import {
  obterMarcaDoOrgao,
  obterModulosNoPainel,
  podeAtenderEsic,
  podeAtenderLgpd,
  podeAtenderOuvidoria,
  podeEditarDadosDoOrgao,
  podeEditarPagina,
  podeVerHistorico,
} from '@/lib/orgao';
import { ehSuperAdmin, exigirOrgaoAtivo } from '@/lib/sessao';

/** Área do órgão: topo com o brasão e o nome do órgão ativo (white-label) e as seções do painel. */
export default async function LayoutDoOrgao({ children }: Readonly<{ children: ReactNode }>) {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  const [marca, totalDeVinculos, modulos] = await Promise.all([
    obterMarcaDoOrgao(orgaoId),
    obterPrisma().member.count({ where: { userId: sessao.user.id } }),
    obterModulosNoPainel(orgaoId),
  ]);
  const secoes = [
    { href: '/', rotulo: 'Início' },
    // O construtor abre em tela cheia, fora desta navegação (volta pelo botão "Painel").
    ...(podeEditarPagina(papel) ? [{ href: '/pagina-inicial', rotulo: 'Página inicial' }] : []),
    { href: '/noticias', rotulo: 'Notícias' },
    { href: '/agenda', rotulo: 'Agenda' },
    { href: '/documentos', rotulo: 'Documentos' },
    { href: '/transparencia', rotulo: 'Transparência' },
    { href: '/vereadores', rotulo: 'Vereadores' },
    { href: '/mesa-diretora', rotulo: 'Mesa Diretora' },
    { href: '/comissoes', rotulo: 'Comissões' },
    ...(podeAtenderOuvidoria(papel) && modulos.ouvidoria.mostrar ? [{ href: '/ouvidoria', rotulo: 'Ouvidoria' }] : []),
    ...(podeAtenderEsic(papel) && modulos.esic.mostrar ? [{ href: '/e-sic', rotulo: 'e-SIC' }] : []),
    ...(podeAtenderLgpd(papel) ? [{ href: '/lgpd', rotulo: 'LGPD' }] : []),
    ...(podeEditarDadosDoOrgao(papel) ? [{ href: '/dados-do-orgao', rotulo: 'Dados do órgão' }] : []),
    ...(podeVerHistorico(papel) ? [{ href: '/historico', rotulo: 'Histórico' }] : []),
  ];

  return (
    <>
      <Cabecalho
        marca={marca}
        titulo="Painel"
        usuario={{ nome: sessao.user.name, email: sessao.user.email }}
        trocarOrgao={totalDeVinculos > 1}
        superAdmin={ehSuperAdmin(sessao)}
      />
      <NavegacaoDoPainel itens={secoes} />
      <main id="conteudo" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </>
  );
}
