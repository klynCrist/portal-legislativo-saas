import { faixaDoContrato, obterPrisma } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import type { ReactNode } from 'react';
import { Brasao, MarcaDaArea } from '@/components/Brasao';
import { type AtalhoDaConta, Casca } from '@/components/casca/Casca';
import type { GrupoDoMenu, ItemDoMenu } from '@/components/casca/MenuLateral';
import { FaixaDoContrato } from '@/components/FaixaDoContrato';
import {
  obterMarcaDoOrgao,
  obterModulosNoPainel,
  podeAtenderEsic,
  podeAtenderLgpd,
  podeAtenderOuvidoria,
  podeEditarDadosDoOrgao,
  podeEditarMenu,
  podeEditarPagina,
  podeVerAvisosDoContrato,
  podeVerHistorico,
} from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { ehSuperAdmin, exigirOrgaoAtivo } from '@/lib/sessao';

/** Só os itens a que o papel tem acesso; grupo que fica vazio some. */
function grupo(titulo: string, itens: (ItemDoMenu | false)[]): GrupoDoMenu[] {
  const visiveis = itens.filter((item): item is ItemDoMenu => Boolean(item));
  return visiveis.length ? [{ titulo, itens: visiveis }] : [];
}

/** Área do órgão: barra lateral com o brasão e o nome do órgão ativo (white-label) e as seções do painel. */
export default async function LayoutDoOrgao({ children }: Readonly<{ children: ReactNode }>) {
  const { sessao, orgaoId, papel } = await exigirOrgaoAtivo();
  const [marca, totalDeVinculos, modulos, faixa] = await Promise.all([
    obterMarcaDoOrgao(orgaoId),
    obterPrisma().member.count({ where: { userId: sessao.user.id } }),
    obterModulosNoPainel(orgaoId),
    // Contrato suspenso: a faixa só para quem cuida do contrato (responsável e administradores).
    podeVerAvisosDoContrato(papel) ? faixaDoContrato(orgaoId, sessao.user.id) : null,
  ]);

  const grupos: GrupoDoMenu[] = [
    { itens: [{ href: '/', rotulo: 'Início', icone: 'inicio' }] },
    // A inicial e as páginas próprias (Fase 8a). O construtor abre em tela cheia, fora desta
    // navegação, e volta pelo botão "Páginas".
    ...grupo('Portal', [
      podeEditarPagina(papel) && { href: '/paginas', rotulo: 'Páginas', icone: 'paginas' },
      podeEditarMenu(papel) && { href: '/menu', rotulo: 'Menu do portal', icone: 'arvore' },
    ]),
    ...grupo('Conteúdo', [
      { href: '/noticias', rotulo: 'Notícias', icone: 'noticia' },
      { href: '/agenda', rotulo: 'Agenda', icone: 'calendario' },
      { href: '/documentos', rotulo: 'Documentos', icone: 'documento' },
      { href: '/transparencia', rotulo: 'Transparência', icone: 'grafico' },
    ]),
    ...grupo('Câmara', [
      { href: '/vereadores', rotulo: 'Vereadores', icone: 'usuario' },
      { href: '/mesa-diretora', rotulo: 'Mesa Diretora', icone: 'pessoas' },
      { href: '/comissoes', rotulo: 'Comissões', icone: 'grupo' },
    ]),
    ...grupo('Atendimento', [
      podeAtenderOuvidoria(papel) && modulos.ouvidoria.mostrar && { href: '/ouvidoria', rotulo: 'Ouvidoria', icone: 'balao' },
      podeAtenderEsic(papel) && modulos.esic.mostrar && { href: '/e-sic', rotulo: 'e-SIC', icone: 'informacao' },
      podeAtenderLgpd(papel) && { href: '/lgpd', rotulo: 'LGPD', icone: 'escudo' },
    ]),
    ...grupo('Administração', [
      podeEditarDadosDoOrgao(papel) && { href: '/dados-do-orgao', rotulo: 'Dados do órgão', icone: 'camara' },
      podeVerHistorico(papel) && { href: '/historico', rotulo: 'Histórico', icone: 'relogio' },
    ]),
  ];

  const vitrine = marca ? enderecoNaVitrine(marca.slug) : null;
  const atalhos: AtalhoDaConta[] = [
    ...(vitrine ? [{ href: vitrine, rotulo: 'Ver o portal', icone: 'externo' as const, externo: true }] : []),
    ...(totalDeVinculos > 1 ? [{ href: '/selecionar-orgao', rotulo: 'Trocar órgão', icone: 'camara' as const }] : []),
    ...(ehSuperAdmin(sessao) ? [{ href: '/super-admin', rotulo: 'Super Admin', icone: 'escudo' as const }] : []),
  ];

  return (
    <Casca
      marca={{
        nome: marca?.nomeOficial ?? 'Painel',
        subtitulo: 'Painel',
        midia: marca ? <Brasao marca={marca} tamanho={36} /> : <MarcaDaArea />,
        href: '/',
      }}
      grupos={grupos}
      rotuloDoMenu="Seções do painel"
      usuario={{ nome: sessao.user.name, email: sessao.user.email }}
      atalhos={atalhos}
      aviso={faixa ? <FaixaDoContrato faixa={faixa} fuso={fusoDaUf(marca?.uf ?? 'MT')} /> : null}
    >
      {children}
    </Casca>
  );
}
