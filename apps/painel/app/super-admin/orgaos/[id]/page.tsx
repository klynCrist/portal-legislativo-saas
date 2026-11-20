import { obterPrismaPlataforma } from '@portal/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BotaoCopiar } from '@/components/BotaoCopiar';
import { DIAS_DE_AVISO, diaDaSuspensao, STATUS_CONTRATO } from '@/lib/contrato';
import { linkDoConvite } from '@/lib/convites';
import { rotuloDoPapel } from '@/lib/orgao';
import { exigirSuperAdmin } from '@/lib/sessao';
import { FormularioContrato, FormularioConvite } from './Formularios';

interface PaginaProps {
  params: Promise<{ id: string }>;
}

const DATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Cuiaba' });
const NOMES_DOS_TEMPLATES: Record<string, string> = { camara: 'Câmara' };

async function buscarOrgao(id: string) {
  return obterPrismaPlataforma().organization.findUnique({
    where: { id },
    include: {
      config: true,
      contratos: { orderBy: { criadoEm: 'desc' }, take: 1 },
      dominios: { orderBy: { criadoEm: 'asc' } },
      members: { include: { user: { select: { name: true, email: true } } }, orderBy: { createdAt: 'asc' } },
      invitations: { where: { status: 'pending' }, orderBy: { createdAt: 'desc' } },
    },
  });
}

export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  await exigirSuperAdmin();
  const orgao = await buscarOrgao((await params).id);
  return { title: `${orgao?.name ?? 'Órgão'} · Super Admin` };
}

export default async function DetalheDoOrgao({ params }: PaginaProps) {
  await exigirSuperAdmin();
  const orgao = await buscarOrgao((await params).id);
  if (!orgao) notFound();

  const contrato = orgao.contratos[0];
  const agora = new Date();

  return (
    <>
      <Link href="/super-admin" className="text-sm underline">
        ← Órgãos
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">{orgao.name}</h1>
      {orgao.config ? (
        <p className="mt-1 text-gray-700">
          CNPJ {orgao.config.cnpj} · {orgao.config.municipio}/{orgao.config.uf} · Template{' '}
          {NOMES_DOS_TEMPLATES[orgao.config.template] ?? orgao.config.template} v{orgao.config.templateVersao}
        </p>
      ) : null}
      <p className="mt-1 font-mono text-sm text-gray-700">
        {orgao.slug}.{process.env.DOMINIO_VITRINES ?? '<vitrines>'}
      </p>

      <section aria-labelledby="titulo-contrato" className="mt-8 rounded-md border border-gray-300 bg-white p-6">
        <h2 id="titulo-contrato" className="text-lg font-semibold">
          Contrato
        </h2>
        {contrato ? (
          <>
            <p className="mt-2">
              <span className={`rounded px-2 py-0.5 text-sm ${STATUS_CONTRATO[contrato.status].classe}`}>
                {STATUS_CONTRATO[contrato.status].rotulo}
              </span>
              {contrato.suspensoEm ? (
                <span className="ml-2 text-sm text-gray-700">
                  Suspenso em {DATA.format(contrato.suspensoEm)} (dia{' '}
                  {Math.min(diaDaSuspensao(contrato.suspensoEm, agora), DIAS_DE_AVISO)} de {DIAS_DE_AVISO})
                </span>
              ) : null}
            </p>
            <FormularioContrato orgaoId={orgao.id} statusAtual={contrato.status} />
          </>
        ) : (
          <p className="mt-2 text-gray-700">Órgão sem contrato.</p>
        )}
      </section>

      <section aria-labelledby="titulo-acesso" className="mt-6 rounded-md border border-gray-300 bg-white p-6">
        <h2 id="titulo-acesso" className="text-lg font-semibold">
          Administradores e convites
        </h2>
        {orgao.members.length > 0 ? (
          <ul className="mt-3 space-y-1">
            {orgao.members.map((membro) => (
              <li key={membro.id}>
                {membro.user.name} · {membro.user.email}{' '}
                <span className="text-gray-600">({rotuloDoPapel(membro.role)})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-gray-700">Ninguém aceitou convite ainda.</p>
        )}

        {orgao.invitations.length > 0 ? (
          <>
            <h3 className="mt-6 font-medium">Convites pendentes</h3>
            <ul className="mt-2 space-y-3">
              {orgao.invitations.map((convite) => {
                const expirado = convite.expiresAt <= agora;
                const link = linkDoConvite(convite.id);
                return (
                  <li key={convite.id} className="rounded border border-gray-200 p-3">
                    <p>
                      {convite.email}{' '}
                      <span className="text-sm text-gray-600">
                        {expirado ? '(expirado)' : `(válido até ${DATA.format(convite.expiresAt)})`}
                      </span>
                    </p>
                    {expirado ? null : (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <code className="break-all rounded bg-gray-100 px-2 py-1 text-sm">{link}</code>
                        <BotaoCopiar texto={link} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}

        <FormularioConvite orgaoId={orgao.id} />
      </section>

      <section aria-labelledby="titulo-dominios" className="mt-6 rounded-md border border-gray-300 bg-white p-6">
        <h2 id="titulo-dominios" className="text-lg font-semibold">
          Domínios próprios
        </h2>
        {orgao.dominios.length > 0 ? (
          <ul className="mt-3 space-y-1 font-mono text-sm">
            {orgao.dominios.map((dominio) => (
              <li key={dominio.id}>
                {dominio.host} {dominio.canonico ? <span className="font-sans text-gray-600">(canônico)</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-gray-700">Só o endereço padrão, por enquanto.</p>
        )}
      </section>
    </>
  );
}
