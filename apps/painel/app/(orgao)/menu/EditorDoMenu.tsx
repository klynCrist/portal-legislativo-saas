'use client';

import { type GrupoDoMenu, type ItemDoMenu, type MenuDoPortal, type PaginaPronta, problemasDoMenu } from '@portal/db/menu';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Aviso, Botao, CLASSE_BOTAO, VARIANTES_DO_BOTAO } from '@/components/ui';
import { atualizar, type Destino, incluir, localizar, mover, moverPara, remover } from '@/lib/menu/operacoes';
import { salvarMenu, voltarAoPadrao } from './acoes';
import { ContextoDoEditor, type EditorDoMenuApi, type PaginaPropriaNoEditor } from './contexto';
import { IncluirNoMenu } from './IncluirNoMenu';
import { ItemDoEditor } from './ItemDoEditor';

interface EditorDoMenuProps {
  menuSalvo: MenuDoPortal;
  menuPadrao: MenuDoPortal;
  /** O órgão ainda usa o menu padrão do template. */
  ePadrao: boolean;
  paginasProntas: PaginaPronta[];
  paginasProprias: PaginaPropriaNoEditor[];
}

/** Leva o foco a um controle depois que a lista se redesenha (o item pode ter mudado de lugar). */
function focarDepois(id: string) {
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
}

/** Os textos do editor: nome no portal, destino e por que um item não aparece. */
function textosDoEditor(paginasProntas: PaginaPronta[], paginasProprias: PaginaPropriaNoEditor[]) {
  const prontas = new Map(paginasProntas.map((pagina) => [pagina.href, pagina.rotulo]));
  const proprias = new Map(paginasProprias.map((pagina) => [pagina.id, pagina]));
  const rotuloPadrao = (item: ItemDoMenu): string | null => {
    if (item.tipo === 'pagina') return prontas.get(item.href) ?? null;
    if (item.tipo === 'propria') return proprias.get(item.paginaId)?.titulo ?? null;
    return null;
  };
  const nome = (item: ItemDoMenu): string => {
    if (item.rotulo?.trim()) return item.rotulo.trim();
    if (item.tipo === 'grupo') return 'Grupo sem nome';
    if (item.tipo === 'externo') return item.url || 'Link sem endereço';
    return rotuloPadrao(item) ?? (item.tipo === 'propria' ? 'Página excluída' : item.href);
  };
  const destino = (item: ItemDoMenu): { texto: string; aviso?: string } => {
    if (item.tipo === 'grupo') return { texto: `${item.itens.length} ${item.itens.length === 1 ? 'link' : 'links'}` };
    if (item.tipo === 'externo') return { texto: item.url || 'Sem endereço' };
    if (item.tipo === 'pagina') return prontas.has(item.href) ? { texto: item.href } : { texto: item.href, aviso: 'Essa página não existe mais no portal: remova o item.' };
    const pagina = proprias.get(item.paginaId);
    if (!pagina) return { texto: 'Página excluída', aviso: 'A página foi excluída: remova o item.' };
    return pagina.publicada ? { texto: `/${pagina.slug}` } : { texto: `/${pagina.slug}`, aviso: 'Fora do ar: só aparece no portal depois de publicada.' };
  };
  return { nome, destino, rotuloPadrao };
}

/**
 * Editor do menu do portal (Fase 8b): a lista de itens, com grupos e os links deles, o
 * formulário para incluir e os botões de salvar, descartar e voltar ao padrão. As mudanças
 * ficam no editor até salvar; mudar de página com alterações por salvar pede confirmação.
 */
export function EditorDoMenu({ menuSalvo, menuPadrao, ePadrao, paginasProntas, paginasProprias }: EditorDoMenuProps) {
  const [itens, setItens] = useState<ItemDoMenu[]>(menuSalvo.itens);
  const [salvo, setSalvo] = useState(() => JSON.stringify(menuSalvo.itens));
  const [padrao, setPadrao] = useState(ePadrao);
  const [anuncio, setAnuncio] = useState('');
  const [problemas, setProblemas] = useState<string[]>([]);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'salvando' | 'voltando' | null>(null);
  const [confirmandoPadrao, setConfirmandoPadrao] = useState(false);

  const alterado = JSON.stringify(itens) !== salvo;
  const grupos = useMemo(() => itens.filter((item): item is GrupoDoMenu => item.tipo === 'grupo'), [itens]);
  const textos = useMemo(() => textosDoEditor(paginasProntas, paginasProprias), [paginasProntas, paginasProprias]);

  useEffect(() => {
    if (!alterado) return;
    const antesDeSair = (evento: BeforeUnloadEvent) => evento.preventDefault();
    window.addEventListener('beforeunload', antesDeSair);
    return () => window.removeEventListener('beforeunload', antesDeSair);
  }, [alterado]);

  const mudar = useCallback((novos: ItemDoMenu[], frase: string) => {
    setItens(novos);
    setAnuncio(frase);
    setMensagem(null);
  }, []);

  const api: EditorDoMenuApi = {
    grupos,
    ...textos,
    mover: (id, passo) => {
      const novos = mover(itens, id, passo);
      const posicao = localizar(novos, id);
      const item = novos.find((candidato) => candidato.id === id) ?? posicao?.grupo?.itens[posicao.indice];
      if (posicao && item) {
        const onde = posicao.grupo ? ` do grupo “${textos.nome(posicao.grupo)}”` : '';
        mudar(novos, `“${textos.nome(item)}” agora é o item ${posicao.indice + 1} de ${posicao.total}${onde}.`);
      }
      focarDepois(`${passo < 0 ? 'subir' : 'descer'}-${id}`);
    },
    moverPara: (id, destino) => {
      const novos = moverPara(itens, id, destino);
      const posicao = localizar(novos, id);
      const item = posicao?.grupo ? posicao.grupo.itens[posicao.indice] : novos[posicao?.indice ?? -1];
      if (item) mudar(novos, `“${textos.nome(item)}” foi para ${posicao?.grupo ? `o grupo “${textos.nome(posicao.grupo)}”` : 'o topo do menu'}.`);
      focarDepois(`onde-${id}`);
    },
    atualizar: (id, mudanca) => {
      setItens(atualizar(itens, id, mudanca));
      setMensagem(null);
    },
    remover: (id) => {
      const posicao = localizar(itens, id);
      const item = posicao?.grupo ? posicao.grupo.itens[posicao.indice] : itens[posicao?.indice ?? -1];
      mudar(remover(itens, id), item ? `“${textos.nome(item)}” saiu do menu.` : 'O item saiu do menu.');
      focarDepois('titulo-itens');
    },
  };

  function incluirNoMenu(novo: ItemDoMenu, destino: Destino) {
    // O grupo escolhido pode ter saído do menu depois: aí, o item entra no topo.
    const valido = destino.tipo === 'grupo' && grupos.some((grupo) => grupo.id === destino.id) ? destino : ({ tipo: 'topo' } as const);
    const lugar = valido.tipo === 'grupo' ? `no fim do grupo “${textos.nome(grupos.find((grupo) => grupo.id === valido.id) as GrupoDoMenu)}”` : 'no fim do topo do menu';
    mudar(incluir(itens, novo, valido), `“${textos.nome(novo)}” entrou ${lugar}. Salve o menu para o portal mudar.`);
  }

  async function salvarAgora() {
    setProblemas([]);
    setMensagem(null);
    const locais = problemasDoMenu({ itens }, { paginasProntas, paginasProprias: new Set(paginasProprias.map((pagina) => pagina.id)) });
    if (locais.length > 0) {
      setProblemas(locais);
      return;
    }
    setOcupado('salvando');
    try {
      const resposta = await salvarMenu({ itens });
      if (resposta.ok) {
        setSalvo(JSON.stringify(itens));
        setPadrao(false);
        setMensagem(resposta.mensagem);
      } else {
        setProblemas(resposta.problemas);
      }
    } catch {
      setProblemas(['Sem conexão: o menu não foi salvo. Tente de novo.']);
    } finally {
      setOcupado(null);
    }
  }

  async function voltarAoPadraoAgora() {
    setProblemas([]);
    setOcupado('voltando');
    try {
      const resposta = await voltarAoPadrao();
      if (resposta.ok) {
        setItens(menuPadrao.itens);
        setSalvo(JSON.stringify(menuPadrao.itens));
        setPadrao(true);
        setConfirmandoPadrao(false);
        setMensagem(resposta.mensagem);
      } else {
        setProblemas(resposta.problemas);
      }
    } catch {
      setProblemas(['Sem conexão: o menu não mudou. Tente de novo.']);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <ContextoDoEditor.Provider value={api}>
      <div className="space-y-8">
        {padrao ? (
          <Aviso tipo="info">Este é o menu padrão do template. Ao salvar uma mudança, o órgão passa a ter o menu dele.</Aviso>
        ) : null}

        <section aria-labelledby="titulo-itens">
          <h2 id="titulo-itens" tabIndex={-1} className="text-lg font-semibold focus:outline-none">
            Itens do menu
          </h2>
          <p className="mt-1 text-sm text-tinta-suave">
            Na ordem em que aparecem no portal. Os grupos abrem uma lista com os links deles.
          </p>
          <ol className="mt-4 space-y-3">
            {itens.map((item, indice) => (
              <ItemDoEditor key={item.id} item={item} posicao={indice + 1} total={itens.length} grupoPai={null} />
            ))}
          </ol>
        </section>

        <IncluirNoMenu grupos={grupos} paginasProntas={paginasProntas} paginasProprias={paginasProprias} aoIncluir={incluirNoMenu} />

        {problemas.length > 0 ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-semibold">O menu não foi salvo. Corrija antes:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {problemas.map((problema) => (
                <li key={problema}>{problema}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="cartao sticky bottom-3 z-10 flex flex-wrap items-center gap-3 p-4 shadow-lg">
          <Botao type="button" onClick={salvarAgora} pendente={ocupado === 'salvando'} disabled={ocupado !== null}>
            Salvar o menu
          </Botao>
          <button
            type="button"
            onClick={() => {
              setItens(JSON.parse(salvo) as ItemDoMenu[]);
              setProblemas([]);
              setAnuncio('As alterações foram descartadas.');
            }}
            disabled={!alterado || ocupado !== null}
            className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}
          >
            Descartar alterações
          </button>
          <p className="text-sm text-tinta-suave" aria-live="polite">
            {alterado ? 'Alterações ainda não salvas: o portal só muda ao salvar.' : (mensagem ?? 'Sem alterações.')}
          </p>
          {padrao ? null : (
            <div className="basis-full">
              {confirmandoPadrao ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                  <p>O menu do órgão sai do portal e volta o padrão do template. O menu de agora fica no histórico. Confirma?</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={voltarAoPadraoAgora}
                      disabled={ocupado !== null}
                      aria-busy={ocupado === 'voltando' || undefined}
                      className={`${CLASSE_BOTAO} bg-red-700 text-white shadow-sm hover:bg-red-800 focus-visible:outline-red-800`}
                    >
                      Sim, voltar ao padrão
                    </button>
                    <button type="button" onClick={() => setConfirmandoPadrao(false)} className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}>
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmandoPadrao(true)}
                  className="rounded text-sm font-semibold text-red-800 underline decoration-1 underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800"
                >
                  Voltar ao menu padrão do template
                </button>
              )}
            </div>
          )}
        </div>

        <div role="status" className="sr-only">
          {anuncio}
        </div>
      </div>
    </ContextoDoEditor.Provider>
  );
}
