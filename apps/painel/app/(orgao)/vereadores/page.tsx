import { listarVereadoresDoPainel } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Paginacao } from '@/components/Paginacao';
import { Aviso, CLASSE_LINK, CLASSE_LINK_BOTAO, Etiqueta, CLASSE_BOTAO, VARIANTES_DO_BOTAO, CLASSE_CAMPO } from '@/components/ui';
import { paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { SITUACOES_DO_VEREADOR, situacaoDoVereadorDoParametro } from '@/lib/vereadores';

export const metadata: Metadata = { title: 'Vereadores' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = `mt-1.5 ${CLASSE_CAMPO}`;

export default async function Vereadores({ searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const busca = await searchParams;
  const situacao = situacaoDoVereadorDoParametro(textoDoParametro(busca.situacao));
  const nome = (textoDoParametro(busca.busca) ?? '').trim().slice(0, 100);
  const resultado = await listarVereadoresDoPainel(orgaoId, { situacao, busca: nome || null }, paginaDoParametro(busca.pagina));
  const filtrando = situacao !== 'em-exercicio' || Boolean(nome);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="titulo-da-pagina">Vereadores</h1>
        <Link href="/vereadores/novo" className={CLASSE_LINK_BOTAO}>
          Novo vereador
        </Link>
      </div>
      <p className="mt-2 text-tinta-suave">
        Quem aparece no portal, com foto, partido, biografia e contato do gabinete. A{' '}
        <Link href="/mesa-diretora" className={CLASSE_LINK}>
          Mesa Diretora
        </Link>{' '}
        e as{' '}
        <Link href="/comissoes" className={CLASSE_LINK}>
          comissões
        </Link>{' '}
        usam este cadastro.
      </p>

      {textoDoParametro(busca.excluido) ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">Vereador excluído. Os dados ficaram guardados no histórico.</Aviso>
        </div>
      ) : null}

      {/* `key` com o valor da URL: "Limpar" navega sem recarregar, e só remontando o campo ele volta ao padrão. */}
      <form action="/vereadores" aria-label="Filtrar vereadores" className="mt-6 flex flex-wrap items-end gap-4 cartao p-4">
        <div className="min-w-0 grow basis-48">
          <label htmlFor="filtro-situacao" className="text-sm font-medium">
            Situação
          </label>
          <select key={situacao} id="filtro-situacao" name="situacao" defaultValue={situacao} className={CAMPO}>
            {SITUACOES_DO_VEREADOR.map((s) => (
              <option key={s.valor} value={s.valor}>
                {s.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 grow basis-64">
          <label htmlFor="filtro-busca" className="text-sm font-medium">
            Nome ou partido
          </label>
          <input key={nome} id="filtro-busca" name="busca" type="search" defaultValue={nome} className={CAMPO} />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}
          >
            Filtrar
          </button>
          {filtrando ? (
            <Link href="/vereadores" className={CLASSE_LINK}>
              Limpar
            </Link>
          ) : null}
        </div>
      </form>

      <p role="status" className="mt-6 text-tinta-suave">
        {resultado.total === 0
          ? filtrando
            ? 'Nenhum vereador com esses filtros.'
            : 'Nenhum vereador em exercício. Cadastre pelo botão “Novo vereador”.'
          : `${resultado.total} ${resultado.total === 1 ? 'vereador' : 'vereadores'}.`}
      </p>

      {resultado.itens.length > 0 ? (
        <div className="mt-4 overflow-x-auto cartao">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Vereadores, na ordem em que aparecem no portal</caption>
            <thead className="border-b border-linha bg-papel text-xs tracking-[0.06em] text-tinta-fraca uppercase">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Vereador
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Mesa Diretora
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Comissões
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Situação
                </th>
              </tr>
            </thead>
            <tbody>
              {resultado.itens.map((vereador) => (
                <tr key={vereador.id} className="border-t border-linha transition-colors hover:bg-papel">
                  <td className="px-4 py-3">
                    <Link href={`/vereadores/${vereador.id}`} className={`font-medium ${CLASSE_LINK}`}>
                      {vereador.nome}
                    </Link>
                    {vereador.partido ? <span className="block text-tinta-suave">{vereador.partido}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-tinta-suave">{vereador.cargoNaMesa?.cargo ?? '—'}</td>
                  <td className="px-4 py-3 text-tinta-suave">{vereador._count.comissoes || '—'}</td>
                  <td className="px-4 py-3">
                    <Etiqueta tom={vereador.ativo ? 'verde' : 'cinza'}>{vereador.ativo ? 'Em exercício' : 'Fora do mandato'}</Etiqueta>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <Paginacao
        pagina={resultado.pagina}
        totalDePaginas={resultado.totalDePaginas}
        caminho="/vereadores"
        parametros={{ situacao: situacao === 'em-exercicio' ? null : situacao, busca: nome }}
      />
    </>
  );
}
