import { obterPrisma } from '@portal/db';
import type { Metadata } from 'next';
import { Brasao } from '@/components/Brasao';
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
      <main id="conteudo" className="mx-auto max-w-md px-4 py-16">
        <h1 className="text-2xl font-semibold">Convite inválido ou expirado</h1>
        <p className="mt-2 text-gray-700">Peça um novo convite à equipe WWS.</p>
      </main>
    );
  }

  const [marca, conta, sessao] = await Promise.all([
    obterMarcaDoOrgao(convite.organizationId),
    obterPrisma().user.findUnique({ where: { email: convite.email }, select: { id: true } }),
    obterSessao(),
  ]);
  const nomeDoOrgao = marca?.nomeOficial ?? convite.organization.name;

  return (
    <main id="conteudo" className="mx-auto max-w-md px-4 py-16">
      {marca ? (
        <div className="mb-6 flex items-center gap-3">
          <Brasao marca={marca} tamanho={48} />
          <p className="font-semibold">{nomeDoOrgao}</p>
        </div>
      ) : null}
      <h1 className="text-2xl font-semibold">Convite para o painel</h1>
      <p className="mt-2 text-gray-700">Você recebeu um convite para administrar o portal deste órgão.</p>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-gray-900">
        <dt className="text-gray-600">Órgão</dt>
        <dd className="font-medium">{nomeDoOrgao}</dd>
        <dt className="text-gray-600">E-mail</dt>
        <dd className="font-medium">{convite.email}</dd>
      </dl>

      {sessao && sessao.user.email === convite.email ? (
        // Já entrou (por exemplo, depois da verificação em duas etapas): só falta aceitar.
        <AceitarConvite conviteId={convite.id} />
      ) : sessao ? (
        <div className="mt-6 space-y-3">
          <p className="text-gray-700">
            Você está conectado como <strong>{sessao.user.email}</strong>. Saia para aceitar este convite com
            o e-mail convidado.
          </p>
          <form action={sair}>
            <button type="submit" className="underline">
              Sair
            </button>
          </form>
        </div>
      ) : (
        <FormularioConvite conviteId={convite.id} email={convite.email} contaExiste={conta !== null} />
      )}
    </main>
  );
}
