import { BLOCOS_CAMARA_V1, type BlocoDaPagina } from '@portal/blocos';
import { Fragment, type ReactNode } from 'react';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { Abertura } from './Abertura';
import { AcessoRapido } from './AcessoRapido';
import { Agenda } from './Agenda';
import { AnimacoesDaPagina } from './AnimacoesDaPagina';
import { Banner } from './Banner';
import { Destaques } from './Destaques';
import { Mapa } from './Mapa';
import { MesaDiretora } from './MesaDiretora';
import { Numeros } from './Numeros';
import { Texto } from './Texto';
import { UltimasNoticias } from './UltimasNoticias';
import { Video } from './Video';

/**
 * Margem de cima de cada bloco: depois da abertura (que vai de ponta a ponta), um pouco
 * menos. Embaixo do cabeçalho da página própria, nenhuma: o cabeçalho já tem a dele.
 */
function margem(anterior: BlocoDaPagina | undefined, comCabecalho: boolean): string {
  if (!anterior) return comCabecalho ? '' : 'mt-10 sm:mt-12';
  return anterior.tipo === 'Abertura' ? 'mt-14 sm:mt-16' : 'mt-16 sm:mt-20';
}

function Bloco({ bloco, orgao, classe }: { bloco: BlocoDaPagina; orgao: OrgaoDaVitrine; classe: string }) {
  const base = { orgao, id: bloco.id, classe };
  switch (bloco.tipo) {
    case 'Abertura':
      return <Abertura {...base} props={bloco.props} />;
    case 'AcessoRapido':
      return <AcessoRapido {...base} props={bloco.props} />;
    case 'UltimasNoticias':
      return <UltimasNoticias {...base} props={bloco.props} />;
    case 'Agenda':
      return <Agenda {...base} props={bloco.props} />;
    case 'Numeros':
      return <Numeros {...base} props={bloco.props} />;
    case 'MesaDiretora':
      return <MesaDiretora {...base} props={bloco.props} />;
    case 'Destaques':
      return <Destaques {...base} props={bloco.props} />;
    case 'Banner':
      return <Banner {...base} props={bloco.props} />;
    case 'Video':
      return <Video {...base} props={bloco.props} />;
    case 'Mapa':
      return <Mapa {...base} props={bloco.props} />;
    case 'Texto':
      return <Texto {...base} props={bloco.props} />;
  }
}

/**
 * Página montada com blocos (Template Câmara v1). Sem a abertura, que traz o nome do
 * órgão no `h1`, a página ganha um `h1` só para o leitor de tela: toda página tem um.
 * A página própria (Fase 8a) traz o `cabecalho` com o título dela, que é o `h1`.
 *
 * Na vitrine, cada bloco depois da abertura vai num marcador `data-revelar`: o que está
 * abaixo da tela entra ao rolar (AnimacoesDaPagina, que também conta os números).
 *
 * Na prévia do construtor (`previa`), cada bloco vai dentro de um marcador que a moldura
 * usa para o clique escolher o bloco; o bloco que não tem o que mostrar agora fica vazio,
 * e a prévia mostra no lugar o aviso de `data-vazio`. Ali não há animação: a página é
 * desenhada de novo a cada alteração.
 */
export function PaginaDeBlocos({
  blocos,
  orgao,
  previa = false,
  cabecalho,
}: {
  blocos: BlocoDaPagina[];
  orgao: OrgaoDaVitrine;
  previa?: boolean;
  /** Cabeçalho da página própria, com o `h1`, antes dos blocos. */
  cabecalho?: ReactNode;
}) {
  const temAbertura = blocos.some((bloco) => bloco.tipo === 'Abertura');
  return (
    <>
      {cabecalho ?? (temAbertura ? null : <h1 className="sr-only">{orgao.nomeOficial}</h1>)}
      {blocos.map((bloco, indice) => {
        const desenho = <Bloco bloco={bloco} orgao={orgao} classe={margem(blocos[indice - 1], Boolean(cabecalho))} />;
        if (!previa) {
          if (bloco.tipo === 'Abertura') return <Fragment key={bloco.id}>{desenho}</Fragment>;
          return (
            <div key={bloco.id} data-revelar="">
              {desenho}
            </div>
          );
        }
        return (
          <div
            key={bloco.id}
            data-bloco={bloco.id}
            data-vazio={`${BLOCOS_CAMARA_V1[bloco.tipo].rotulo}: nada para mostrar agora. Na vitrine, este bloco só aparece quando tiver conteúdo.`}
          >
            {desenho}
          </div>
        );
      })}
      {previa ? null : <AnimacoesDaPagina />}
    </>
  );
}
