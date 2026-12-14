'use client';

import { type GrupoDoMenu, type ItemDoMenu, LIMITES_DO_MENU } from '@portal/db/menu';
import { type ReactNode, useState } from 'react';
import { CLASSE_BOTAO, Campo, Selecao, VARIANTES_DO_BOTAO } from '@/components/ui';
import { useEditorDoMenu } from './contexto';

const TIPOS: Record<ItemDoMenu['tipo'], string> = {
  pagina: 'Página do portal',
  propria: 'Página própria',
  externo: 'Link para outro site',
  grupo: 'Grupo',
};

const BOTAO_PEQUENO = `${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario} min-h-9 px-3 py-1.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-50`;

/** Botão que não age na ponta da lista: `aria-disabled` em vez de `disabled`, para o foco não se perder. */
function BotaoDoItem({ id, desativado, aoClicar, children }: { id: string; desativado: boolean; aoClicar: () => void; children: ReactNode }) {
  return (
    <button id={id} type="button" aria-disabled={desativado || undefined} onClick={desativado ? undefined : aoClicar} className={BOTAO_PEQUENO}>
      {children}
    </button>
  );
}

/** Remover: o grupo com links pede confirmação (os links saem junto). */
function RemoverDoMenu({ item, nome }: { item: ItemDoMenu; nome: string }) {
  const editor = useEditorDoMenu();
  const [confirmando, setConfirmando] = useState(false);
  const links = item.tipo === 'grupo' ? item.itens.length : 0;
  if (confirmando) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
        <p>
          O grupo “{nome}” sai do menu com {links === 1 ? 'o link' : `os ${links} links`} dele. Confirma?
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => editor.remover(item.id)} className={`${CLASSE_BOTAO} min-h-9 bg-red-700 px-3 py-1.5 text-white hover:bg-red-800`}>
            Sim, remover o grupo
          </button>
          <button type="button" onClick={() => setConfirmando(false)} className={BOTAO_PEQUENO}>
            Cancelar
          </button>
        </div>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => (links > 0 ? setConfirmando(true) : editor.remover(item.id))}
      className="rounded text-sm font-semibold text-red-800 underline decoration-1 underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800"
    >
      Remover do menu<span className="sr-only">: “{nome}”</span>
    </button>
  );
}

/** Campos do item: o texto no menu, o endereço do link externo e em que lugar do menu ele fica. */
function CamposDoItem({ item, grupoPai }: { item: ItemDoMenu; grupoPai: GrupoDoMenu | null }) {
  const editor = useEditorDoMenu();
  const padrao = editor.rotuloPadrao(item);
  return (
    <div className="mt-3 flex flex-wrap items-start gap-3">
      <Campo
        id={`rotulo-${item.id}`}
        name={`rotulo-${item.id}`}
        rotulo={item.tipo === 'grupo' ? 'Nome do grupo' : 'Texto no menu'}
        value={item.rotulo ?? ''}
        placeholder={padrao ?? ''}
        onChange={(evento) => editor.atualizar(item.id, { rotulo: evento.target.value })}
        maxLength={LIMITES_DO_MENU.rotulo}
        ajuda={padrao ? 'Vazio, fica o nome da página.' : undefined}
        className="min-w-48 grow basis-60"
      />
      {item.tipo === 'externo' ? (
        <Campo
          id={`url-${item.id}`}
          name={`url-${item.id}`}
          rotulo="Endereço do site"
          type="url"
          inputMode="url"
          value={item.url}
          placeholder="https://"
          onChange={(evento) => editor.atualizar(item.id, { url: evento.target.value })}
          maxLength={LIMITES_DO_MENU.url}
          spellCheck={false}
          className="min-w-48 grow basis-72"
        />
      ) : null}
      {item.tipo !== 'grupo' && editor.grupos.length > 0 ? (
        <Selecao
          // Remonta quando o item muda de lugar, para o valor mostrado acompanhar.
          key={grupoPai?.id ?? 'topo'}
          id={`onde-${item.id}`}
          name={`onde-${item.id}`}
          rotulo="Fica em"
          value={grupoPai?.id ?? 'topo'}
          opcoes={[
            { valor: 'topo', rotulo: 'Topo do menu' },
            ...editor.grupos.map((grupo) => ({ valor: grupo.id, rotulo: `Grupo “${grupo.rotulo || 'sem nome'}”` })),
          ]}
          onChange={(evento) => editor.moverPara(item.id, evento.target.value === 'topo' ? { tipo: 'topo' } : { tipo: 'grupo', id: evento.target.value })}
          className="min-w-48 basis-60"
        />
      ) : null}
    </div>
  );
}

/**
 * Um item no editor do menu, num `<fieldset>` com o nome na legenda: tipo e destino, texto
 * no menu, posição (subir e descer), lugar (topo ou grupo) e remover. O grupo traz os links
 * dele embaixo, com os mesmos controles.
 */
export function ItemDoEditor({ item, posicao, total, grupoPai }: { item: ItemDoMenu; posicao: number; total: number; grupoPai: GrupoDoMenu | null }) {
  const editor = useEditorDoMenu();
  const nome = editor.nome(item);
  const destino = editor.destino(item);
  const onde = grupoPai ? ` do grupo “${grupoPai.rotulo || 'sem nome'}”` : '';
  return (
    <li className="cartao p-4">
      <fieldset>
        <legend className="sr-only">{`${TIPOS[item.tipo]}, item ${posicao} de ${total}${onde}: ${nome}`}</legend>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-[0.08em] text-tinta-fraca uppercase">{TIPOS[item.tipo]}</p>
            <p className="mt-0.5 font-semibold break-words text-tinta">{nome}</p>
            <p className="text-sm break-all text-tinta-suave">{destino.texto}</p>
            {destino.aviso ? <p className="mt-1 text-sm font-semibold text-amber-900">{destino.aviso}</p> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <BotaoDoItem id={`subir-${item.id}`} desativado={posicao === 1} aoClicar={() => editor.mover(item.id, -1)}>
              Subir<span className="sr-only">: “{nome}”</span>
            </BotaoDoItem>
            <BotaoDoItem id={`descer-${item.id}`} desativado={posicao === total} aoClicar={() => editor.mover(item.id, 1)}>
              Descer<span className="sr-only">: “{nome}”</span>
            </BotaoDoItem>
          </div>
        </div>
        <CamposDoItem item={item} grupoPai={grupoPai} />
        <div className="mt-3">
          <RemoverDoMenu item={item} nome={nome} />
        </div>
        {item.tipo === 'grupo' ? (
          item.itens.length > 0 ? (
            <ol className="mt-4 space-y-3 border-l-2 border-linha pl-4">
              {item.itens.map((link, indice) => (
                <ItemDoEditor key={link.id} item={link} posicao={indice + 1} total={item.itens.length} grupoPai={item} />
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-tinta-suave">Grupo vazio: inclua links nele em “Incluir no menu”.</p>
          )
        ) : null}
      </fieldset>
    </li>
  );
}
