import { listarAnosDosDocumentos, listarDocumentosDoPainel, listarTiposDeDocumento, tituloDoDocumento } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Paginacao } from '@/components/Paginacao';
import { Aviso, CLASSE_LINK, CLASSE_LINK_BOTAO, EtiquetaDePublicacao, CLASSE_BOTAO, VARIANTES_DO_BOTAO, CLASSE_CAMPO } from '@/components/ui';
import { paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { FILTRO_DE_PUBLICACAO, situacaoDoParametro } from '@/lib/publicacao';
import { exigirOrgaoAtivo } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Documentos' };

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CAMPO = `mt-1.5 ${CLASSE_CAMPO}`;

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
        <h1 className="titulo-da-pagina">Documentos legislativos</h1>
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
      <p className="mt-2 text-tinta-suave">Leis, resoluções, projetos, requerimentos e outros documentos da Câmara.</p>

      {textoDoParametro(busca.excluido) ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">Documento excluído. Os dados ficaram guardados no histórico.</Aviso>
        </div>
      ) : null}

      {tipos.length === 0 ? (
        <p className="mt-6 cartao p-4 text-tinta-suave">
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
            className="mt-6 flex flex-wrap items-end gap-4 cartao p-4"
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
                className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}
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

          <p role="status" className="mt-6 text-tinta-suave">
            {resultado.total === 0
              ? filtrando
                ? 'Nenhum documento com esses filtros.'
                : 'Nenhum documento ainda. Comece pelo botão “Novo documento”.'
              : `${resultado.total} ${resultado.total === 1 ? 'documento' : 'documentos'}.`}
          </p>

          {resultado.itens.length > 0 ? (
            <div className="mt-4 overflow-x-auto cartao">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">Documentos do órgão, do mais recente ao mais antigo</caption>
                <thead className="border-b border-linha bg-papel text-xs tracking-[0.06em] text-tinta-fraca uppercase">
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
                    <tr key={documento.id} className="border-t border-linha transition-colors hover:bg-papel align-top">
                      <td className="px-4 py-3">
                        <Link href={`/documentos/${documento.id}`} className={`font-medium ${CLASSE_LINK}`}>
                          {tituloDoDocumento({ tipo: documento.tipo.nome, numero: documento.numero, ano: documento.ano })}
                        </Link>
                        <span className="mt-1 line-clamp-2 block text-tinta-suave">{documento.ementa}</span>
                        {documento.situacao ? <span className="mt-1 block text-tinta-fraca">{documento.situacao}</span> : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">{dataCivil(documento.data)}</td>
                      <td className="px-4 py-3 text-tinta-suave">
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
