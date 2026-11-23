import { escurecerAteContraste } from '@portal/ui';
import type { CSSProperties, ReactNode } from 'react';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { Atalhos } from './Atalhos';
import { AvisoCookies } from './AvisoCookies';
import { BarraAcessibilidade } from './BarraAcessibilidade';
import { Cabecalho } from './Cabecalho';
import { fonteTexto, fonteTitulo } from './fontes';
import { MENU_PRINCIPAL } from './menu';
import { Navegacao } from './Navegacao';
import { Rodape } from './Rodape';
import { VLibras } from './VLibras';

/** Fundo das faixas claras do template (`--color-papel` no globals.css). */
const PAPEL = '#fafaf9';

/**
 * Casca do Template Câmara v1: atalhos, barra de acessibilidade, cabeçalho, menu,
 * rodapé, VLibras e aviso de cookies. É código, igual para todos os órgãos deste
 * template; cada órgão muda só o conteúdo e as cores (com contraste garantido).
 */
export function Shell({ orgao, children }: { orgao: OrgaoDaVitrine; children: ReactNode }) {
  const tema = {
    '--cor-primaria': orgao.tema.primaria,
    '--cor-primaria-texto': orgao.tema.textoSobrePrimaria,
    // Texto e links na cor do órgão também aparecem sobre o "papel" das faixas claras:
    // se preciso, escurece mais um pouco para manter 4,5:1 nos dois fundos.
    '--cor-primaria-forte': escurecerAteContraste(orgao.tema.primariaParaTexto, PAPEL),
    '--cor-destaque': orgao.tema.destaque,
    '--cor-destaque-texto': orgao.tema.textoSobreDestaque,
  } as CSSProperties;

  return (
    <div
      style={tema}
      className={`${fonteTexto.variable} ${fonteTitulo.variable} flex min-h-screen flex-col overflow-x-clip bg-white font-sans text-tinta`}
    >
      <Atalhos />
      <BarraAcessibilidade />
      <Cabecalho orgao={orgao} />
      <Navegacao itens={MENU_PRINCIPAL} />
      <main id="conteudo" tabIndex={-1} className="container-portal flex-1 pb-20 focus:outline-none">
        {children}
      </main>
      <Rodape orgao={orgao} />
      <VLibras />
      <AvisoCookies />
    </div>
  );
}
