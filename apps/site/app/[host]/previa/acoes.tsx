'use server';

import { blocosDaPaginaPropria, lerPagina, MAXIMO_DE_BLOCOS, TAMANHO_MAXIMO_DA_PAGINA, tituloDaPagina } from '@portal/blocos';
import { ipDaRequisicao } from '@portal/ui';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { consumirUso } from '@/lib/limite';
import { orgaoDaRequisicao } from '@/lib/orgao';
import { PaginaDeBlocos } from '@/templates/camara/v1/blocos/PaginaDeBlocos';

/** O construtor manda o rascunho a cada pausa na edição: folga para editar à vontade. */
const DESENHOS_POR_MINUTO = 120;
const UM_MINUTO = 60 * 1000;

function Aviso({ children }: { children: ReactNode }) {
  return <p className="cartao mt-10 p-6 text-tinta-suave">{children}</p>;
}

/**
 * Desenha o rascunho que o construtor do painel mandou para a moldura da prévia, com os
 * mesmos blocos e dados da vitrine (Fase 6b). Na página própria (Fase 8a), com o título no
 * cabeçalho e só os blocos que ela aceita, como em /{endereço}. Não grava nada, e os blocos só leem
 * o que já é público. O órgão vem do host, como em toda a vitrine; os blocos passam pela
 * mesma leitura da página publicada (`lerPagina`). Quem chamar a ação fora do painel só
 * vê o resultado no próprio navegador.
 */
export async function desenharPrevia(dados: unknown, pagina?: unknown): Promise<ReactNode> {
  const orgao = await orgaoDaRequisicao();
  if (!orgao) return null;

  const limite = `previa:${orgao.id}:${ipDaRequisicao(await headers()) ?? 'sem-ip'}`;
  if (!consumirUso(limite, DESENHOS_POR_MINUTO, UM_MINUTO)) {
    return <Aviso>Muitas atualizações seguidas. A prévia volta em alguns segundos.</Aviso>;
  }

  if (JSON.stringify(dados ?? null).length > TAMANHO_MAXIMO_DA_PAGINA) {
    return <Aviso>A página ficou grande demais para a prévia: encurte os textos longos ou remova blocos.</Aviso>;
  }
  // O construtor não passa do limite de blocos: mais que isso não vem dele, e cada bloco consulta o banco.
  const conteudo = typeof dados === 'object' && dados !== null ? (dados as { content?: unknown }).content : null;
  if (Array.isArray(conteudo) && conteudo.length > MAXIMO_DE_BLOCOS) {
    return <Aviso>A página passou de {MAXIMO_DE_BLOCOS} blocos: remova alguns para ver a prévia.</Aviso>;
  }
  if (pagina === 'propria') {
    const cabecalho = <CabecalhoDaPagina titulo={tituloDaPagina(dados) || 'Página sem título'} />;
    const blocos = blocosDaPaginaPropria(dados);
    if (blocos.length === 0) {
      return (
        <>
          {cabecalho}
          <Aviso>A página está sem blocos. Inclua um bloco no construtor.</Aviso>
        </>
      );
    }
    return <PaginaDeBlocos blocos={blocos} orgao={orgao} previa cabecalho={cabecalho} />;
  }
  const { blocos } = lerPagina(dados);
  if (blocos.length === 0) return <Aviso>A página está sem blocos. Inclua um bloco no construtor.</Aviso>;
  return <PaginaDeBlocos blocos={blocos} orgao={orgao} previa />;
}
