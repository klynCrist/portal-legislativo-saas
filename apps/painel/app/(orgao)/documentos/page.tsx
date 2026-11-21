import { listarAnosDosDocumentos, listarDocumentosDoPainel, listarTiposDeDocumento, tituloDoDocumento } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Paginacao } from '@/components/Paginacao';
import { Aviso, CLASSE_LINK, CLASSE_LINK_BOTAO, EtiquetaDePublicacao } from '@/components/ui';
import { paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { FILTRO_DE_PUBLICACAO, situacaoDoParametro } from '@/lib/publicacao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Documentos' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = 'mt-1 block w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-gray-900';

/** "21/11/2026" (data civil: sem fuso). */
function dataCivil(data: Date): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(data);
}

export default async function Documentos({ searchParams }: PaginaProps) {
  const { orgaoId } = await exigirOrgaoAtivo();
  const busca = await searchParams;
  const [tipos, anos] = await Promise.all([listarTiposDeDocumento(orgaoId), listarAnosDosDocumentos(orgaoId)]);

  const tipoNaUrl = textoDoParametro(busca.tipo);
  const tipoId = tipos.some((t) => t.id === tipoNaUrl) ? (tipoNaUrl ?? null) : null;
  const anoNaUrl = Number(textoDoParametro(busca.ano));
  const ano = anos.includes(anoNaUrl) ? anoNaUrl : null;
  const situacao = situacaoDoParametro(textoDoParametro(busca.situacao));
  const termo = (textoDoParametro(busca.busca) ?? '').trim().slice(0, 100);

  const resultado = await listarDocumentosDoPainel(
    orgaoId,
    { tipoId, ano, situacao, busca: termo || null },
    paginaDoParametro(busca.pagina),
  );
  const filtrando = Boolean(tipoId || ano || situacao || termo);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Documentos legislativos</h1>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/documentos/tipos" className={CLASSE_LINK}>
            Tipos de documento
          </Link>
          {tipos.length > 0 ? (
            <Link href="/documentos/novo" className={CLASSE_LINK_BOTAO}>
              Novo documento
            </Link>
          ) : null}
        </div>
      </div>
      <p className="mt-2 text-gray-700">Leis, resoluções, projetos, requerimentos e outros documentos da Câmara.</p>

      {textoDoParametro(busca.excluido) ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">Documento excluído. Os dados ficaram guardados no histórico.</Aviso>
        </div>
      ) : null}

      {tipos.length === 0 ? (
        <p className="mt-6 rounded-md border border-gray-300 bg-white p-4 text-gray-800">
          Antes do primeiro documento, cadastre os tipos que a Câmara usa (ex.: Lei Ordinária, Requerimento) em{' '}
          <Link href="/documentos/tipos" className={CLASSE_LINK}>
            Tipos de documento
          </Link>
          .
        </p>
      ) : (
        <>
          {/* `key` com o valor da URL: "Limpar" navega sem recarregar, e só remontando o campo ele volta ao padrão. */}
          <form
            action="/documentos"
            aria-label="Filtrar documentos"
            className="mt-6 flex flex-wrap items-end gap-4 rounded-md border border-gray-300 bg-white p-4"
          >
            <div className="min-w-0 grow basis-48">
              <label htmlFor="filtro-tipo" className="text-sm font-medium">
                Tipo
              </label>
              <select key={tipoId ?? ''} id="filtro-tipo" name="tipo" defaultValue={tipoId ?? ''} className={CAMPO}>
                <option value="">Todos</option>
                {tipos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 grow basis-32">
              <label htmlFor="filtro-ano" className="text-sm font-medium">
                Ano
              </label>
              <select key={ano ?? ''} id="filtro-ano" name="ano" defaultValue={ano ?? ''} className={CAMPO}>
                <option value="">Todos</option>
                {anos.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 grow basis-40">
              <label htmlFor="filtro-situacao" className="text-sm font-medium">
                No portal
              </label>
              <select key={situacao ?? ''} id="filtro-situacao" name="situacao" defaultValue={situacao ?? ''} className={CAMPO}>
                <option value="">Todos</option>
                {FILTRO_DE_PUBLICACAO.map((s) => (
                  <option key={s.valor} value={s.valor}>
                    {s.rotulo}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 grow basis-64">
              <label htmlFor="filtro-busca" className="text-sm font-medium">
                Número (ex.: 12/2026) ou palavra
              </label>
              <input key={termo} id="filtro-busca" name="busca" type="search" defaultValue={termo} className={CAMPO} />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="rounded-md border border-gray-500 bg-white px-4 py-2 font-medium hover:bg-gray-100 focus:outline-2 focus:outline-offset-2 focus:outline-blue-800"
              >
                Filtrar
              </button>
              {filtrando ? (
                <Link href="/documentos" className={CLASSE_LINK}>
                  Limpar
                </Link>
              ) : null}
            </div>
          </form>

          <p role="status" className="mt-6 text-gray-700">
            {resultado.total === 0
              ? filtrando
                ? 'Nenhum documento com esses filtros.'
                : 'Nenhum documento ainda. Comece pelo botão “Novo documento”.'
              : `${resultado.total} ${resultado.total === 1 ? 'documento' : 'documentos'}.`}
          </p>

          {resultado.itens.length > 0 ? (
            <div className="mt-4 overflow-x-auto rounded-md border border-gray-300 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">Documentos do órgão, do mais recente ao mais antigo</caption>
                <thead className="bg-gray-100">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-semibold">
                      Documento
                    </th>
                    <th scope="col" className="px-4 py-2 font-semibold">
                      Data
                    </th>
                    <th scope="col" className="px-4 py-2 font-semibold">
                      Texto integral
                    </th>
                    <th scope="col" className="px-4 py-2 font-semibold">
                      No portal
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.itens.map((documento) => (
                    <tr key={documento.id} className="border-t border-gray-200 align-top">
                      <td className="px-4 py-3">
                        <Link href={`/documentos/${documento.id}`} className={`font-medium ${CLASSE_LINK}`}>
                          {tituloDoDocumento({ tipo: documento.tipo.nome, numero: documento.numero, ano: documento.ano })}
                        </Link>
                        <span className="mt-1 line-clamp-2 block text-gray-700">{documento.ementa}</span>
                        {documento.situacao ? <span className="mt-1 block text-gray-600">{documento.situacao}</span> : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">{dataCivil(documento.data)}</td>
                      <td className="px-4 py-3 text-gray-700">
                        {documento.arquivoId ? 'PDF enviado' : documento.arquivoUrl ? 'Link externo' : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <EtiquetaDePublicacao publicado={documento.publicado} />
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
            caminho="/documentos"
            parametros={{ tipo: tipoId, ano: ano ? String(ano) : null, situacao, busca: termo }}
          />
        </>
      )}
    </>
  );
}
