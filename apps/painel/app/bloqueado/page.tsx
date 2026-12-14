import { acessoDoOrgao, obterPrisma } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { TelaDeEntrada } from '@/components/TelaDeEntrada';
import { Botao } from '@/components/ui';
import { sair } from '@/lib/acoes-sessao';
import { exigirSessao } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Painel bloqueado' };

/**
 * Para onde vai quem entra no painel de um órgão com o contrato bloqueado ou encerrado.
 * Os dados continuam guardados; a reativação do contrato devolve o acesso na hora.
 */
export default async function PainelBloqueado() {
  const sessao = await exigirSessao();
  const orgaoId = sessao.session.activeOrganizationId;
  if (!orgaoId) redirect('/selecionar-orgao');
  const { bloqueado, status } = await acessoDoOrgao(orgaoId);
  if (!bloqueado) redirect('/');

  const [orgao, vinculos] = await Promise.all([
    obterPrisma().organization.findUnique({ where: { id: orgaoId }, select: { name: true } }),
    obterPrisma().member.count({ where: { userId: sessao.user.id } }),
  ]);

  return (
    <TelaDeEntrada nome={orgao?.name} titulo="Painel bloqueado">
      <p className="mt-3 text-sm text-tinta">
        {status === 'ENCERRADO'
          ? `O contrato do portal da ${orgao?.name ?? 'Câmara'} foi encerrado, e o painel não está mais disponível.`
          : `O contrato do portal da ${orgao?.name ?? 'Câmara'} está suspenso e o prazo terminou: o painel foi bloqueado, e o portal mostra uma página de indisponibilidade com os contatos oficiais da Câmara.`}
      </p>
      <p className="mt-3 text-sm text-tinta-suave">
        Nenhum dado foi apagado. Assim que o contrato for regularizado, o painel e o portal voltam a funcionar na hora.
        Para regularizar, fale com a equipe WWS.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {vinculos > 1 ? (
          <Link
            href="/selecionar-orgao"
            className="inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold text-marca underline decoration-marca/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
          >
            Trocar de órgão
          </Link>
        ) : null}
        <form action={sair}>
          <Botao variante="secundario">Sair</Botao>
        </form>
      </div>
    </TelaDeEntrada>
  );
}
