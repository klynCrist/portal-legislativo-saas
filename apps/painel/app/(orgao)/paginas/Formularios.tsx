'use client';

import { gerarSlug } from '@portal/ui';
import { useActionState, useState } from 'react';
import { Aviso, Botao, Campo } from '@/components/ui';
import type { EstadoFormulario } from '@/lib/formulario';
import { alterarEnderecoDoPainel, criarPaginaDoPainel } from './acoes';

/** Os mesmos limites do banco (`TAMANHO_DO_ENDERECO_DA_PAGINA`, `TAMANHO_DO_TITULO_DA_PAGINA`). */
const TAMANHO_DO_ENDERECO = 60;
const TAMANHO_DO_TITULO = 120;

/**
 * Nova página: o endereço acompanha o título até a pessoa escrever um dela. Ao sair do
 * campo, o endereço fica no formato aceito (minúsculas, sem acentos, hífens).
 */
export function FormularioNovaPagina({ enderecoDoPortal }: { enderecoDoPortal: string | null }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(criarPaginaDoPainel, {});
  const [titulo, setTitulo] = useState('');
  const [endereco, setEndereco] = useState('');
  const [enderecoEscrito, setEnderecoEscrito] = useState(false);
  const enderecoNaTela = enderecoEscrito ? endereco : gerarSlug(titulo, TAMANHO_DO_ENDERECO);

  return (
    <form action={acao} className="grid gap-4 sm:grid-cols-2 sm:items-start">
      <Campo
        id="nova-titulo"
        rotulo="Título da página"
        name="titulo"
        value={titulo}
        onChange={(evento) => setTitulo(evento.target.value)}
        erro={estado.erros?.titulo}
        ajuda="Aparece no topo da página, na busca e no mapa do site. Dá para mudar no construtor."
        maxLength={TAMANHO_DO_TITULO}
        required
      />
      <Campo
        id="nova-endereco"
        rotulo="Endereço da página"
        name="endereco"
        value={enderecoNaTela}
        onChange={(evento) => {
          setEnderecoEscrito(true);
          setEndereco(evento.target.value);
        }}
        onBlur={() => {
          if (enderecoEscrito) setEndereco(gerarSlug(endereco, TAMANHO_DO_ENDERECO));
        }}
        erro={estado.erros?.endereco}
        ajuda={
          <>
            Minúsculas, números e hífens. A página fica em{' '}
            <span className="font-mono break-all">
              {enderecoDoPortal ?? ''}/{enderecoNaTela || '…'}
            </span>
            .
          </>
        }
        maxLength={TAMANHO_DO_ENDERECO}
        spellCheck={false}
        autoCapitalize="none"
      />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Botao pendente={pendente}>Criar e abrir no construtor</Botao>
        {estado.mensagem ? <Aviso tipo="erro">{estado.mensagem}</Aviso> : null}
      </div>
    </form>
  );
}

/** Muda o endereço de uma página própria; a linha da lista leva o `id`, que não muda. */
export function FormularioDoEndereco({ pagina }: { pagina: { id: string; slug: string; titulo: string } }) {
  const [estado, acao, pendente] = useActionState<EstadoFormulario, FormData>(alterarEnderecoDoPainel, {});
  const campoId = `endereco-${pagina.id}`;

  return (
    <form action={acao} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={pagina.slug} />
      <div className="min-w-48 grow">
        <Campo
          // Remonta com o endereço novo depois de salvar (o valor do campo vem do servidor).
          key={pagina.slug}
          id={campoId}
          rotulo={`Novo endereço de “${pagina.titulo}”`}
          name="endereco"
          defaultValue={estado.erros ? estado.valores?.endereco : pagina.slug}
          erro={estado.erros?.endereco}
          ajuda="Links para o endereço antigo (em outros sites ou já compartilhados) deixam de funcionar."
          maxLength={TAMANHO_DO_ENDERECO}
          spellCheck={false}
          autoCapitalize="none"
          required
        />
      </div>
      <Botao pendente={pendente} variante="secundario">
        Mudar endereço
      </Botao>
      {estado.mensagem && !estado.erros ? (
        <div className="basis-full">
          <Aviso tipo="sucesso">{estado.mensagem}</Aviso>
        </div>
      ) : null}
    </form>
  );
}
