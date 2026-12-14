import { type EventoDeAcesso, listarAcessos, ROTULO_DO_EVENTO_DE_ACESSO } from '@portal/db';
import { fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Paginacao } from '@/components/Paginacao';
import { CLASSE_BOTAO, CLASSE_CAMPO, ContagemDaLista, EstadoVazio, VARIANTES_DO_BOTAO } from '@/components/ui';
import { dataHora, paginaDoParametro, textoDoParametro } from '@/lib/formatos';
import { exigirSuperAdmin } from '@/lib/sessao';

// Com a mesma checagem da página: para quem não é super admin, nem o título aparece no 404.
export async function generateMetadata(): Promise<Metadata> {
  await exigirSuperAdmin();
  return { title: 'Acessos' };
}

/** As contas são de vários órgãos: as horas ficam no fuso da equipe WWS. */
const FUSO_DA_EQUIPE = fusoDaUf('MT');

/** Eventos que pedem atenção (tentativa recusada ou senha certa sem o código). */
const DE_ATENCAO = new Set<string>(['login_recusado', 'segundo_fator_recusado', 'senha_aceita']);

interface PaginaProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Registro de acessos às contas do painel: login, verificação em duas etapas, cadastro e
 * convite. Os registros não podem ser alterados nem apagados pelo painel.
 */
export default async function Acessos({ searchParams }: PaginaProps) {
  await exigirSuperAdmin();
  const busca = await searchParams;
  const email = (textoDoParametro(busca.email) ?? '').trim().slice(0, 254);
  const acessos = await listarAcessos({ email: email || null, pagina: paginaDoParametro(busca.pagina) });

  return (
    <>
      <h1 className="titulo-da-pagina">Acessos</h1>
      <p className="mt-2 text-tinta-suave">
        Entradas no painel, tentativas recusadas, verificação em duas etapas e convites, de todas as contas. Os registros
        não podem ser alterados nem apagados.
      </p>

      {/* `key` com o valor da URL: "Limpar" navega sem recarregar, e só remontando o campo ele volta ao padrão. */}
      <form action="/super-admin/acessos" aria-label="Filtrar acessos" className="mt-6 flex flex-wrap items-end gap-4 cartao p-4">
        <div className="min-w-0 grow basis-64">
          <label htmlFor="filtro-email" className="text-sm font-medium">
            E-mail
          </label>
          <input key={email} id="filtro-email" name="email" type="search" defaultValue={email} className={CLASSE_CAMPO} />
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.secundario}`}>
            Filtrar
          </button>
          {email ? (
            <Link href="/super-admin/acessos" className={`${CLASSE_BOTAO} ${VARIANTES_DO_BOTAO.fantasma}`}>
              Limpar
            </Link>
          ) : null}
        </div>
      </form>

      {acessos.total === 0 ? (
        <EstadoVazio icone="escudo" titulo={email ? 'Nenhum acesso para esse e-mail.' : 'Nenhum acesso registrado ainda.'}>
          Cada entrada no painel, tentativa recusada e mudança na verificação em duas etapas fica registrada aqui.
        </EstadoVazio>
      ) : (
        <>
          <ContagemDaLista>
            {acessos.total} {acessos.total === 1 ? 'registro' : 'registros'}
            {email ? ` para “${email}”` : ''}.
          </ContagemDaLista>
          <section
            aria-label="Acessos às contas"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: região rolável precisa do foco (WCAG 2.1.1).
            tabIndex={0}
            className="mt-3 overflow-x-auto cartao focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Acessos às contas, do mais recente para o mais antigo</caption>
              <thead className="cabecalho-da-tabela">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Quando
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Conta
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    O que aconteceu
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    De onde
                  </th>
                </tr>
              </thead>
              <tbody>
                {acessos.itens.map((acesso) => (
                  <tr key={acesso.id} className="border-t border-linha align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-tinta-suave">
                      <time dateTime={acesso.criadoEm.toISOString()}>{dataHora(acesso.criadoEm, FUSO_DA_EQUIPE)}</time>
                    </td>
                    <td className="min-w-48 px-4 py-3 text-tinta [overflow-wrap:anywhere]">
                      {acesso.email ?? 'sem e-mail'}
                      {acesso.email && !acesso.usuarioId ? <span className="block text-tinta-fraca">sem conta</span> : null}
                    </td>
                    <td className={`min-w-56 px-4 py-3 text-tinta ${DE_ATENCAO.has(acesso.evento) ? 'font-semibold' : ''}`}>
                      {ROTULO_DO_EVENTO_DE_ACESSO[acesso.evento as EventoDeAcesso] ?? acesso.evento}
                      {acesso.orgaoNome ? <span className="block font-normal text-tinta-suave">{acesso.orgaoNome}</span> : null}
                    </td>
                    <td className="px-4 py-3 text-tinta-suave">
                      {acesso.ip ?? 'IP desconhecido'}
                      {acesso.navegador ? <span className="block max-w-64 text-xs text-tinta-fraca [overflow-wrap:anywhere]">{acesso.navegador}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <Paginacao
        pagina={acessos.pagina}
        totalDePaginas={acessos.totalDePaginas}
        caminho="/super-admin/acessos"
        parametros={{ email: email || null }}
      />
    </>
  );
}
