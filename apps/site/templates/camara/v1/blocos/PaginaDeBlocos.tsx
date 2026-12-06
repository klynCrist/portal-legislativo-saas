import { BLOCOS_CAMARA_V1, type BlocoDaPagina } from '@portal/blocos';
import { Fragment } from 'react';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { Abertura } from './Abertura';
import { AcessoRapido } from './AcessoRapido';
import { Agenda } from './Agenda';
import { Destaques } from './Destaques';
import { Mapa } from './Mapa';
import { MesaDiretora } from './MesaDiretora';
import { Texto } from './Texto';
import { UltimasNoticias } from './UltimasNoticias';
import { Video } from './Video';

/** Margem de cima de cada bloco: depois da abertura (que vai de ponta a ponta), um pouco menos. */
function margem(anterior: BlocoDaPagina | undefined): string {
  if (!anterior) return 'mt-10 sm:mt-12';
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
    case 'MesaDiretora':
      return <MesaDiretora {...base} props={bloco.props} />;
    case 'Destaques':
      return <Destaques {...base} props={bloco.props} />;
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
 *
 * Na prévia do construtor (`previa`), cada bloco vai dentro de um marcador que a moldura
 * usa para o clique escolher o bloco; o bloco que não tem o que mostrar agora fica vazio,
 * e a prévia mostra no lugar o aviso de `data-vazio`.
 */
export function PaginaDeBlocos({ blocos, orgao, previa = false }: { blocos: BlocoDaPagina[]; orgao: OrgaoDaVitrine; previa?: boolean }) {
  const temAbertura = blocos.some((bloco) => bloco.tipo === 'Abertura');
  return (
    <>
      {temAbertura ? null : <h1 className="sr-only">{orgao.nomeOficial}</h1>}
      {blocos.map((bloco, indice) => {
        const desenho = <Bloco bloco={bloco} orgao={orgao} classe={margem(blocos[indice - 1])} />;
        if (!previa) return <Fragment key={bloco.id}>{desenho}</Fragment>;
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
    </>
  );
}
