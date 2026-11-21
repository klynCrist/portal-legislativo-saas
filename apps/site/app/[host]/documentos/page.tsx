import { listarDocumentos, obterFiltrosDeDocumentos, termosDeBusca } from '@portal/db';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ItemDocumento } from '@/components/ItemDocumento';
import { Paginacao } from '@/components/Paginacao';
import { exigirOrgao } from '@/lib/orgao';
import { inteiroPositivo, textoDoParametro } from '@/lib/parametros';

export const metadata: Metadata = { title: 'Documentos legislativos' };

interface PaginaProps {
  params: Promise<{ host: string }>;
  searchParams: Promise<{ tipo?: string | string[]; ano?: string | string[]; q?: string | string[]; pagina?: string | string[] }>;
}

const CAMPO = 'mt-1 block w-full rounded border border-gray-500 bg-white px-3 py-2 text-gray-900';

export default async function Documentos({ params, searchParams }: PaginaProps) {
  const orgao = await exigirOrgao(params);
  const busca = await searchParams;
  const tipo = textoDoParametro(busca.tipo) || null;
  const ano = inteiroPositivo(busca.ano);
  const q = (textoDoParametro(busca.q) ?? '').trim().slice(0, 100);

  const [filtros, resultado] = await Promise.all([
    obterFiltrosDeDocumentos(orgao.id),
    listarDocumentos(orgao.id, { tipo, ano, termos: termosDeBusca(q) }, inteiroPositivo(busca.pagina) ?? 1),
  ]);
  if (resultado.total > 0 && resultado.pagina > resultado.totalDePaginas) notFound();
  const filtrando = Boolean(tipo || ano || q);

  return (
    <>
      <h1 className="text-3xl font-bold">Documentos legislativos</h1>
      <p className="mt-2 max-w-3xl text-gray-800">Leis, resoluções, projetos, requerimentos e demais documentos da Câmara.</p>

      {/* Cada campo tem `key` com o valor da URL: ao limpar os filtros, ele volta ao estado certo. */}
      <Form
        action="/documentos"
        aria-label="Filtrar documentos"
        className="mt-6 grid gap-4 rounded-lg border border-gray-300 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_2fr_auto] lg:items-end"
      >
        <div>
          <label htmlFor="filtro-tipo" className="font-medium">
            Tipo
          </label>
          <select key={tipo ?? ''} id="filtro-tipo" name="tipo" defaultValue={tipo ?? ''} className={CAMPO}>
            <option value="">Todos os tipos</option>
            {filtros.tipos.map((opcao) => (
              <option key={opcao.slug} value={opcao.slug}>
                {opcao.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filtro-ano" className="font-medium">
            Ano
          </label>
          <select key={ano ?? ''} id="filtro-ano" name="ano" defaultValue={ano ?? ''} className={CAMPO}>
            <option value="">Todos</option>
            {filtros.anos.map((opcao) => (
              <option key={opcao} value={opcao}>
                {opcao}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="filtro-texto" className="font-medium">
            Número ou palavra-chave
          </label>
          <input
            key={q}
            id="filtro-texto"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Ex.: 1.245/2026 ou orçamento"
            className={`${CAMPO} placeholder:text-gray-600`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="a11y-hc-fundo rounded bg-primaria px-4 py-2 font-medium text-primaria-texto hover:underline focus:outline-2 focus:outline-offset-2"
          >
            Filtrar
          </button>
          {filtrando ? (
            <Link href="/documentos" className="font-medium text-primaria-forte underline">
              Limpar filtros
            </Link>
          ) : null}
        </div>
      </Form>

      <p role="status" className="mt-6 text-gray-800">
        {resultado.total === 0
          ? filtrando
            ? 'Nenhum documento encontrado com esses filtros.'
            : 'Nenhum documento publicado ainda.'
          : `${resultado.total} ${resultado.total === 1 ? 'documento encontrado' : 'documentos encontrados'}.`}
      </p>

      {resultado.itens.length > 0 ? (
        <ul className="mt-4 space-y-4">
          {resultado.itens.map((documento) => (
            <li key={`${documento.tipoSlug}-${documento.ano}-${documento.numero}`}>
              <ItemDocumento documento={documento} />
            </li>
          ))}
        </ul>
      ) : null}

      <Paginacao
        pagina={resultado.pagina}
        totalDePaginas={resultado.totalDePaginas}
        caminho="/documentos"
        parametros={{ tipo, ano: ano ? String(ano) : null, q }}
      />
    </>
  );
}
