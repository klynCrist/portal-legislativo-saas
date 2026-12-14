import { obterPrisma } from '@portal/db';
import type { Metadata } from 'next';
import { TelaDeEntrada } from '@/components/TelaDeEntrada';
import { sair } from '@/lib/acoes-sessao';
import { buscarConviteValido } from '@/lib/convites';
import { obterMarcaDoOrgao } from '@/lib/orgao';
import { obterSessao } from '@/lib/sessao';
import { AceitarConvite, FormularioConvite } from './FormularioConvite';

export const metadata: Metadata = { title: 'Convite' };

interface PaginaProps {
  params: Promise<{ id: string }>;
}

export default async function PaginaConvite({ params }: PaginaProps) {
  const convite = await buscarConviteValido((await params).id);

  if (!convite) {
    return (
      <TelaDeEntrada titulo="Convite inválido ou expirado" descricao="Peça um novo convite à equipe WWS." />
    );
  }

  const [marca, conta, sessao] = await Promise.all([
    obterMarcaDoOrgao(convite.organizationId),
    obterPrisma().user.findUnique({ where: { email: convite.email }, select: { id: true } }),
    obterSessao(),
  ]);
  const nomeDoOrgao = marca?.nomeOficial ?? convite.organization.name;

  return (
    <TelaDeEntrada
      marca={marca}
      nome={nomeDoOrgao}
      titulo="Convite para o painel"
      descricao="Você recebeu um convite para administrar o portal deste órgão."
    >
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg bg-papel px-4 py-3 text-sm text-tinta">
        <dt className="text-tinta-fraca">Órgão</dt>
        <dd className="font-medium">{nomeDoOrgao}</dd>
        <dt className="text-tinta-fraca">E-mail</dt>
        <dd className="font-medium break-all">{convite.email}</dd>
      </dl>

      {sessao && sessao.user.email === convite.email ? (
        // Já entrou (por exemplo, depois da verificação em duas etapas): só falta aceitar.
        <AceitarConvite conviteId={convite.id} />
      ) : sessao ? (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-tinta-suave">
            Você está conectado como <strong>{sessao.user.email}</strong>. Saia para aceitar este convite com
            o e-mail convidado.
          </p>
          <form action={sair}>
            <button type="submit" className="rounded text-marca underline decoration-marca/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca">
              Sair
            </button>
          </form>
        </div>
      ) : (
        <FormularioConvite conviteId={convite.id} email={convite.email} contaExiste={conta !== null} />
      )}
    </TelaDeEntrada>
  );
}
