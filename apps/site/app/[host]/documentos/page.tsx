import { listarDocumentos, obterFiltrosDeDocumentos, termosDeBusca } from '@portal/db';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabecalhoDaPagina } from '@/components/CabecalhoDaPagina';
import { Icone } from '@/components/Icone';
import { ItemDocumento } from '@/components/ItemDocumento';
import { Paginacao } from '@/components/Paginacao';
import { exigirOrgao } from '@/lib/orgao';
import { inteiroPositivo, textoDoParametro } from '@/lib/parametros';

export const metadata: Metadata = { title: 'Documentos legislativos' };

interface PaginaProps {
  params: Promise<{ host: string }>;
  searchParams: Promise<{ tipo?: string | string[]; ano?: string | string[]; q?: string | string[]; pagina?: string | string[] }>;
}

const ROTULO = 'mb-1.5 block text-sm font-semibold text-tinta';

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
      <CabecalhoDaPagina
        titulo="Documentos legislativos"
        descricao={<p>Leis, resoluções, projetos, requerimentos e demais documentos da Câmara.</p>}
      >
        {/* Cada campo tem `key` com o valor da URL: ao limpar os filtros, ele volta ao estado certo. */}
        <Form
          action="/documentos"
          aria-label="Filtrar documentos"
          className="nao-imprimir cartao flex flex-wrap items-end gap-4 p-4 shadow-cartao sm:p-5"
        >
          <div className="grow basis-56">
            <label htmlFor="filtro-tipo" className={ROTULO}>
              Tipo
            </label>
            <select key={tipo ?? ''} id="filtro-tipo" name="tipo" defaultValue={tipo ?? ''} className="campo">
              <option value="">Todos os tipos</option>
              {filtros.tipos.map((opcao) => (
                <option key={opcao.slug} value={opcao.slug}>
                  {opcao.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="grow basis-32">
            <label htmlFor="filtro-ano" className={ROTULO}>
              Ano
            </label>
            <select key={ano ?? ''} id="filtro-ano" name="ano" defaultValue={ano ?? ''} className="campo">
              <option value="">Todos</option>
              {filtros.anos.map((opcao) => (
                <option key={opcao} value={opcao}>
                  {opcao}
                </option>
              ))}
            </select>
          </div>
          <div className="grow-[2] basis-72">
            <label htmlFor="filtro-texto" className={ROTULO}>
              Número ou palavra-chave
            </label>
            <input
              key={q}
              id="filtro-texto"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Ex.: 1.245/2026 ou orçamento"
              className="campo"
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="submit" className="botao botao-primario">
              <Icone nome="busca" className="size-4" />
              Filtrar
            </button>
            {filtrando ? (
              <Link href="/documentos" className="link text-sm font-semibold">
                Limpar filtros
              </Link>
            ) : null}
          </div>
        </Form>
      </CabecalhoDaPagina>

      <p role="status" className="text-sm font-semibold text-tinta-suave">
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
