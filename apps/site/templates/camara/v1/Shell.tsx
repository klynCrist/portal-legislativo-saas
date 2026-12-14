import type { ItemPronto } from '@portal/db/menu';
import { BRANCO, PRETO, primariaForte } from '@portal/ui';
import type { CSSProperties, ReactNode } from 'react';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { Atalhos } from './Atalhos';
import { AvisoCookies } from './AvisoCookies';
import { BarraAcessibilidade } from './BarraAcessibilidade';
import { Cabecalho } from './Cabecalho';
import { fonteTexto, fonteTitulo } from './fontes';
import { Navegacao } from './Navegacao';
import { Rodape } from './Rodape';
import { VLibras } from './VLibras';

/**
 * Casca do Template Câmara v1: atalhos, barra de acessibilidade, cabeçalho, menu,
 * rodapé, VLibras e aviso de cookies. É código, igual para todos os órgãos deste
 * template; cada órgão muda só o conteúdo e as cores (com contraste garantido).
 */
export function Shell({ orgao, menu, children }: { orgao: OrgaoDaVitrine; menu: ItemPronto[]; children: ReactNode }) {
  const tema = {
    '--cor-primaria': orgao.tema.primaria,
    '--cor-primaria-texto': orgao.tema.textoSobrePrimaria,
    // Texto e links na cor do órgão também aparecem sobre o "papel" das faixas claras:
    // se preciso, escurece mais um pouco para manter 4,5:1 nos dois fundos.
    '--cor-primaria-forte': primariaForte(orgao.tema),
    '--cor-destaque': orgao.tema.destaque,
    '--cor-destaque-texto': orgao.tema.textoSobreDestaque,
    // O oposto da cor do texto sobre cada cor: gradiente, arcos e hover vão para esse lado,
    // então o contraste do texto só aumenta (escurece sob texto branco, clareia sob preto).
    '--cor-contra-primaria': orgao.tema.textoSobrePrimaria === PRETO ? BRANCO : PRETO,
    '--cor-contra-destaque': orgao.tema.textoSobreDestaque === PRETO ? BRANCO : PRETO,
    '--cor-primaria-profunda': 'color-mix(in oklab, var(--cor-primaria) 66%, var(--cor-contra-primaria))',
  } as CSSProperties;

  return (
    <div
      style={tema}
      className={`${fonteTexto.variable} ${fonteTitulo.variable} flex min-h-screen flex-col overflow-x-clip bg-white font-sans text-tinta`}
    >
      <Atalhos />
      <BarraAcessibilidade />
      <Cabecalho orgao={orgao} />
      <Navegacao itens={menu} />
      <main id="conteudo" tabIndex={-1} className="container-portal flex-1 pb-20 focus:outline-none">
        {children}
      </main>
      <Rodape orgao={orgao} />
      <VLibras />
      <AvisoCookies />
    </div>
  );
}
