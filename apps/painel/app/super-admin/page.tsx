import { obterPrismaPlataforma, type StatusContrato } from '@portal/db';
import { Icone } from '@portal/ui';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { CLASSE_BOTAO, VARIANTES_DO_BOTAO } from '@/components/super-admin/controles';
import { Iniciais, SeloDoContrato, TituloDaPagina } from '@/components/super-admin/pagina';
import { STATUS_CONTRATO } from '@/lib/contrato';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirSuperAdmin } from '@/lib/sessao';

// A metadata é resolvida à parte do layout: sem a checagem aqui, o título vazaria no 404.
export async function generateMetadata(): Promise<Metadata> {
  await exigirSuperAdmin();
  return { title: 'Super Admin' };
}

interface PaginaProps {
  searchParams: Promise<{ status?: string | string[]; q?: string | string[] }>;
}

const SITUACOES = Object.keys(STATUS_CONTRATO) as StatusContrato[];

function textoDoParametro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

/** Sem maiúsculas nem acentos: "cuiaba" encontra "Cuiabá". */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function enderecoDaLista(status: StatusContrato | null, q: string): string {
  const parametros = new URLSearchParams();
  if (status) parametros.set('status', status);
  if (q) parametros.set('q', q);
  const busca = parametros.toString();
  return busca ? `/super-admin?${busca}` : '/super-admin';
}

function quantidade(total: number, singular: string, plural: string): string {
  return `${total} ${total === 1 ? singular : plural}`;
}

export default async function ListaDeOrgaos({ searchParams }: PaginaProps) {
  await exigirSuperAdmin();
  const orgaos = await obterPrismaPlataforma().organization.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      config: { select: { municipio: true, uf: true } },
      contratos: { orderBy: { criadoEm: 'desc' }, take: 1, select: { status: true } },
      _count: { select: { members: true, dominios: true } },
    },
  });
  const dominioVitrines = process.env.DOMINIO_VITRINES ?? '<vitrines>';

  // Filtros na URL, aplicados à lista já carregada (o Super Admin vê todos os órgãos).
  const busca = await searchParams;
  const statusNaUrl = textoDoParametro(busca.status);
  const situacao = SITUACOES.find((valor) => valor === statusNaUrl) ?? null;
  const q = (textoDoParametro(busca.q) ?? '').trim().slice(0, 100);
  const termos = normalizar(q).split(/\s+/).filter(Boolean);
  const porSituacao = new Map(SITUACOES.map((valor) => [valor, orgaos.filter((orgao) => orgao.contratos[0]?.status === valor).length]));
  const visiveis = orgaos.filter((orgao) => {
    if (situacao && orgao.contratos[0]?.status !== situacao) return false;
    const alvo = normalizar(`${orgao.name} ${orgao.slug} ${orgao.config?.municipio ?? ''} ${orgao.config?.uf ?? ''}`);
    return termos.every((termo) => alvo.includes(termo));
  });
  const filtrando = Boolean(situacao || q);

  const filtro = (ativo: boolean) =>
    `movel inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-sm font-semibold ring-1 ring-inset transition-[transform,background-color,box-shadow] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca ${
      ativo ? 'bg-tinta text-white ring-tinta' : 'bg-white text-tinta-suave ring-linha hover:text-tinta hover:ring-linha-forte'
    }`;
  const contagem = (ativo: boolean) =>
    `rounded-full px-1.5 text-xs tabular-nums ${ativo ? 'bg-white/20 text-white' : 'bg-stone-100 text-tinta-fraca'}`;

  return (
    <>
      <TituloDaPagina
        titulo="Órgãos"
        descricao={
          orgaos.length > 0
            ? `${quantidade(orgaos.length, 'órgão implantado', 'órgãos implantados')} na plataforma.`
            : 'Cada Câmara que contrata o portal entra aqui.'
        }
        acao={
          <Link href="/super-admin/orgaos/novo" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.primario}`}>
            <Icone nome="mais" className="size-4" />
            Implantar órgão
          </Link>
        }
      />

      {orgaos.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-linha-media bg-white px-6 py-16 text-center">
          <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-2xl bg-marca-suave text-marca">
            <Icone nome="camara" className="size-6" />
          </span>
          <p className="mt-4 font-semibold text-tinta">Nenhum órgão implantado ainda.</p>
          <Link href="/super-admin/orgaos/novo" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.primario} mt-6`}>
            <Icone nome="mais" className="size-4" />
            Implantar o primeiro órgão
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
            <nav aria-label="Filtrar pela situação do contrato">
              <ul className="flex flex-wrap gap-2">
                <li>
                  <Link href={enderecoDaLista(null, q)} aria-current={situacao ? undefined : 'page'} className={filtro(!situacao)}>
                    Todos
                    <span className={contagem(!situacao)}>{orgaos.length}</span>
                  </Link>
                </li>
                {SITUACOES.map((valor) => (
                  <li key={valor}>
                    <Link href={enderecoDaLista(valor, q)} aria-current={situacao === valor ? 'page' : undefined} className={filtro(situacao === valor)}>
                      {STATUS_CONTRATO[valor].rotulo}
                      <span className={contagem(situacao === valor)}>{porSituacao.get(valor) ?? 0}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Cada campo tem `key` com o valor da URL: ao limpar os filtros, ele volta ao estado certo. */}
            <Form action="/super-admin" role="search" aria-label="Buscar órgão" className="flex grow items-center gap-2 sm:grow-0">
              {situacao ? <input type="hidden" name="status" value={situacao} /> : null}
              <label htmlFor="busca-orgao" className="sr-only">
                Buscar por nome, endereço ou município
              </label>
              <div className="relative grow">
                <Icone nome="busca" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta-fraca" />
                <input
                  key={q}
                  id="busca-orgao"
                  name="q"
                  type="search"
                  defaultValue={q}
                  placeholder="Nome, endereço ou município"
                  className="block min-h-10 w-full rounded-xl border border-linha-forte bg-white py-2 pr-3 pl-10 text-sm text-tinta placeholder:text-tinta-fraca transition-colors hover:border-tinta-suave focus-visible:border-marca focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-marca sm:w-72"
                />
              </div>
              <button type="submit" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario} min-h-10 py-2`}>
                Buscar
              </button>
            </Form>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-tinta-suave">
            <p role="status">
              {visiveis.length === 0
                ? 'Nenhum órgão com esses filtros.'
                : filtrando
                  ? `${quantidade(visiveis.length, 'órgão encontrado', 'órgãos encontrados')}.`
                  : `${quantidade(visiveis.length, 'órgão', 'órgãos')}.`}
            </p>
            {filtrando ? (
              <Link href="/super-admin" className="font-semibold text-marca underline underline-offset-4 hover:decoration-2">
                Limpar filtros
              </Link>
            ) : null}
          </div>

          {visiveis.length > 0 ? (
            <div className="mt-3 overflow-hidden rounded-2xl border border-linha bg-white shadow-[0_1px_2px_rgb(28_25_23/0.04)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[46rem] text-left text-sm">
                  <caption className="sr-only">Órgãos implantados{filtrando ? ' (lista filtrada)' : ''}</caption>
                  <thead className="border-b border-linha bg-papel text-xs font-semibold tracking-[0.06em] text-tinta-fraca uppercase">
                    <tr>
                      <th scope="col" className="px-5 py-3">
                        Órgão
                      </th>
                      <th scope="col" className="px-5 py-3">
                        Endereço padrão
                      </th>
                      <th scope="col" className="px-5 py-3">
                        Contrato
                      </th>
                      <th scope="col" className="px-5 py-3 text-right">
                        Membros
                      </th>
                      <th scope="col" className="px-5 py-3 text-right">
                        Domínios
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-linha">
                    {visiveis.map((orgao) => {
                      const status = orgao.contratos[0]?.status;
                      const vitrine = enderecoNaVitrine(orgao.slug);
                      return (
                        <tr key={orgao.id} className="transition-colors hover:bg-papel">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <Iniciais nome={orgao.name} />
                              <div className="min-w-0">
                                <Link
                                  href={`/super-admin/orgaos/${orgao.id}`}
                                  className="rounded font-semibold text-tinta underline decoration-linha-media underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
                                >
                                  {orgao.name}
                                </Link>
                                {orgao.config ? (
                                  <p className="mt-0.5 text-tinta-fraca">
                                    {orgao.config.municipio}/{orgao.config.uf}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span className="inline-flex items-center gap-2">
                              <span className="font-mono text-[0.8125rem] text-tinta-suave">
                                {orgao.slug}.{dominioVitrines}
                              </span>
                              {vitrine ? (
                                <a
                                  href={vitrine}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex size-7 items-center justify-center rounded-lg text-tinta-fraca transition-colors hover:bg-stone-100 hover:text-marca focus-visible:outline-2 focus-visible:outline-marca"
                                >
                                  <Icone nome="externo" className="size-4" />
                                  <span className="sr-only">Abrir a vitrine de {orgao.name} (abre em nova aba)</span>
                                </a>
                              ) : null}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            {status ? <SeloDoContrato status={status} /> : <span className="text-tinta-fraca">—</span>}
                          </td>
                          <td className="px-5 py-4 text-right text-tinta-suave tabular-nums">{orgao._count.members}</td>
                          <td className="px-5 py-4 text-right text-tinta-suave tabular-nums">{orgao._count.dominios}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
