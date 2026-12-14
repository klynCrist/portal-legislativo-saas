'use client';

import { type GrupoDoMenu, type ItemDoMenu, LIMITES_DO_MENU, type PaginaPronta, urlExternaValida } from '@portal/db/menu';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { Botao, CLASSE_LINK, Campo, Selecao } from '@/components/ui';
import { type Destino, novoId } from '@/lib/menu/operacoes';
import type { PaginaPropriaNoEditor } from './contexto';

type TipoNovo = ItemDoMenu['tipo'];

const TIPOS: { valor: TipoNovo; rotulo: string }[] = [
  { valor: 'pagina', rotulo: 'Página do portal (notícias, agenda, transparência...)' },
  { valor: 'propria', rotulo: 'Página própria (criada em Páginas)' },
  { valor: 'externo', rotulo: 'Link para outro site' },
  { valor: 'grupo', rotulo: 'Grupo (abre uma lista de links)' },
];

interface IncluirNoMenuProps {
  grupos: GrupoDoMenu[];
  paginasProntas: PaginaPronta[];
  paginasProprias: PaginaPropriaNoEditor[];
  aoIncluir: (item: ItemDoMenu, destino: Destino) => void;
}

/**
 * Formulário para incluir no menu: escolhe o tipo, a página (ou o texto e o endereço do link
 * externo, ou o nome do grupo) e onde o item entra. Só muda o rascunho do editor: o portal
 * muda ao salvar o menu.
 */
export function IncluirNoMenu({ grupos, paginasProntas, paginasProprias, aoIncluir }: IncluirNoMenuProps) {
  const [tipo, setTipo] = useState<TipoNovo>('pagina');
  const [href, setHref] = useState(paginasProntas[0]?.href ?? '/');
  const [paginaId, setPaginaId] = useState(paginasProprias[0]?.id ?? '');
  const [rotulo, setRotulo] = useState('');
  const [url, setUrl] = useState('');
  const [onde, setOnde] = useState('topo');
  const [erros, setErros] = useState<{ rotulo?: string; url?: string }>({});

  function incluirAgora(evento: FormEvent) {
    evento.preventDefault();
    const texto = rotulo.trim();
    const novosErros: typeof erros = {};
    if ((tipo === 'externo' || tipo === 'grupo') && !texto) novosErros.rotulo = tipo === 'grupo' ? 'Escreva o nome do grupo.' : 'Escreva o texto do link.';
    if (tipo === 'externo' && !urlExternaValida(url.trim())) novosErros.url = 'Use um endereço completo, começando com https://.';
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;

    const id = novoId();
    const opcional = texto ? { rotulo: texto } : {};
    const novo: ItemDoMenu =
      tipo === 'grupo'
        ? { id, tipo: 'grupo', rotulo: texto, itens: [] }
        : tipo === 'externo'
          ? { id, tipo: 'externo', url: url.trim(), rotulo: texto }
          : tipo === 'propria'
            ? { id, tipo: 'propria', paginaId, ...opcional }
            : { id, tipo: 'pagina', href, ...opcional };
    aoIncluir(novo, tipo === 'grupo' || ondeValido === 'topo' ? { tipo: 'topo' } : { tipo: 'grupo', id: ondeValido });
    setRotulo('');
    setUrl('');
  }

  const semProprias = tipo === 'propria' && paginasProprias.length === 0;
  // O grupo escolhido pode ter saído do menu: aí, vale o topo.
  const ondeValido = onde === 'topo' || grupos.some((grupo) => grupo.id === onde) ? onde : 'topo';
  return (
    <section aria-labelledby="titulo-incluir" className="cartao p-5 sm:p-6">
      <h2 id="titulo-incluir" className="text-lg font-semibold">
        Incluir no menu
      </h2>
      <form onSubmit={incluirAgora} className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-start">
        <Selecao
          id="incluir-tipo"
          name="tipo"
          rotulo="O que incluir"
          value={tipo}
          opcoes={TIPOS}
          onChange={(evento) => {
            setTipo(evento.target.value as TipoNovo);
            setErros({});
          }}
          className="sm:col-span-2"
        />
        {tipo === 'pagina' ? (
          <Selecao
            id="incluir-pagina"
            name="pagina"
            rotulo="Página do portal"
            value={href}
            opcoes={paginasProntas.map((pagina) => ({ valor: pagina.href, rotulo: `${pagina.rotulo} (${pagina.href})` }))}
            onChange={(evento) => setHref(evento.target.value)}
          />
        ) : null}
        {tipo === 'propria' && !semProprias ? (
          <Selecao
            id="incluir-propria"
            name="propria"
            rotulo="Página própria"
            value={paginaId}
            opcoes={paginasProprias.map((pagina) => ({ valor: pagina.id, rotulo: `${pagina.titulo}${pagina.publicada ? '' : ' (fora do ar)'}` }))}
            onChange={(evento) => setPaginaId(evento.target.value)}
            ajuda="Página fora do ar só aparece no menu depois de publicada."
          />
        ) : null}
        {semProprias ? (
          <p className="text-sm text-tinta-suave sm:col-span-2">
            O órgão ainda não tem páginas próprias. Crie a primeira em{' '}
            <Link href="/paginas" className={CLASSE_LINK}>
              Páginas
            </Link>
            .
          </p>
        ) : null}
        {semProprias ? null : (
          <Campo
            id="incluir-rotulo"
            name="rotulo"
            rotulo={tipo === 'grupo' ? 'Nome do grupo' : tipo === 'externo' ? 'Texto do link' : 'Texto no menu (opcional)'}
            value={rotulo}
            onChange={(evento) => setRotulo(evento.target.value)}
            maxLength={LIMITES_DO_MENU.rotulo}
            erro={erros.rotulo}
            ajuda={tipo === 'pagina' || tipo === 'propria' ? 'Vazio, fica o nome da página.' : undefined}
          />
        )}
        {tipo === 'externo' ? (
          <Campo
            id="incluir-url"
            name="url"
            rotulo="Endereço do site"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={url}
            onChange={(evento) => setUrl(evento.target.value)}
            maxLength={LIMITES_DO_MENU.url}
            erro={erros.url}
            spellCheck={false}
          />
        ) : null}
        {tipo !== 'grupo' && !semProprias && grupos.length > 0 ? (
          <Selecao
            id="incluir-onde"
            name="onde"
            rotulo="Onde entra"
            value={ondeValido}
            opcoes={[
              { valor: 'topo', rotulo: 'No fim do topo do menu' },
              ...grupos.map((grupo) => ({ valor: grupo.id, rotulo: `No fim do grupo “${grupo.rotulo || 'sem nome'}”` })),
            ]}
            onChange={(evento) => setOnde(evento.target.value)}
          />
        ) : null}
        {semProprias ? null : (
          <div className="sm:col-span-2">
            <Botao variante="secundario">Incluir no menu</Botao>
          </div>
        )}
      </form>
    </section>
  );
}
