import type { CSSProperties, ReactNode } from 'react';
import type { OrgaoDaVitrine } from '@/lib/orgao';
import { Atalhos } from './Atalhos';
import { AvisoCookies } from './AvisoCookies';
import { BarraAcessibilidade } from './BarraAcessibilidade';
import { Cabecalho } from './Cabecalho';
import { Rodape } from './Rodape';
import { VLibras } from './VLibras';

/**
 * Casca do Template Câmara v1: atalhos, barra de acessibilidade, cabeçalho,
 * rodapé, VLibras e aviso de cookies. É código, igual para todos os órgãos deste
 * template; cada órgão muda só o conteúdo e as cores (com contraste garantido).
 */
export function Shell({ orgao, children }: { orgao: OrgaoDaVitrine; children: ReactNode }) {
  const tema = {
    '--cor-primaria': orgao.tema.primaria,
    '--cor-primaria-texto': orgao.tema.textoSobrePrimaria,
    '--cor-primaria-forte': orgao.tema.primariaParaTexto,
    '--cor-destaque': orgao.tema.destaque,
    '--cor-destaque-texto': orgao.tema.textoSobreDestaque,
  } as CSSProperties;

  return (
    <div style={tema} className="flex min-h-screen flex-col bg-white text-gray-900">
      <Atalhos />
      <BarraAcessibilidade />
      <Cabecalho orgao={orgao} />
      <main id="conteudo" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 focus:outline-none">
        {children}
      </main>
      <Rodape orgao={orgao} />
      <VLibras />
      <AvisoCookies />
    </div>
  );
}
