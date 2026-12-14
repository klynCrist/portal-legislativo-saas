import { acessoBloqueado, avisosDoContrato, modulosDoContrato, obterPrismaPlataforma, RESUMO_DA_IMAGEM } from '@portal/db';
import { dataHoraNoFuso, fusoDaUf, Icone } from '@portal/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BotaoDeCopiar } from '@/components/super-admin/BotaoDeCopiar';
import { Cartao, Iniciais, SeloDoContrato, TituloDaPagina } from '@/components/super-admin/pagina';
import { linkDoConvite } from '@/lib/convites';
import { CORES_PADRAO } from '@/lib/identidade';
import { OPCOES_DO_MODO, ROTULOS_DOS_MODULOS } from '@/lib/modulos';
import { enderecoDoBrasaoNoPainel, rotuloDoPapel } from '@/lib/orgao';
import { enderecoNaVitrine } from '@/lib/requisicao';
import { exigirSuperAdmin } from '@/lib/sessao';
import { dataEHoraDoAviso, diasAte, diasDesde } from '@/lib/suspensao';
import { AvisosDoContrato } from './AvisosDoContrato';
import {
  FormularioContatosDoContrato,
  FormularioContrato,
  FormularioConvite,
  FormularioIdentidade,
  FormularioModulos,
  FormularioProrrogacao,
} from './Formularios';

interface PaginaProps {
  params: Promise<{ id: string }>;
}

const DATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Cuiaba' });
const NOMES_DOS_TEMPLATES: Record<string, string> = { camara: 'Câmara' };

async function buscarOrgao(id: string) {
  return obterPrismaPlataforma().organization.findUnique({
    where: { id },
    include: {
      config: { include: { brasaoArquivo: { select: RESUMO_DA_IMAGEM } } },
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
  const vitrine = enderecoNaVitrine(orgao.slug);
  const brasao = orgao.config ? enderecoDoBrasaoNoPainel(orgao.slug, orgao.config) : null;
  const fuso = fusoDaUf(orgao.config?.uf ?? 'MT');
  const avisos = contrato ? await avisosDoContrato(obterPrismaPlataforma(), orgao.id) : [];
  const bloqueado = contrato ? acessoBloqueado(contrato, agora) : false;
  const prazo =
    contrato?.status === 'SUSPENSO' && contrato.suspensoEm && contrato.bloqueioEm
      ? { dia: diasDesde(contrato.suspensoEm, agora), total: diasDesde(contrato.suspensoEm, contrato.bloqueioEm) }
      : null;
  // A nova data do bloqueio: a partir de amanhã e, se ainda suspenso, depois do bloqueio previsto.
  const baseDaProrrogacao =
    contrato?.status === 'SUSPENSO' && contrato.bloqueioEm && contrato.bloqueioEm > agora ? contrato.bloqueioEm : agora;
  const minimoDaProrrogacao = dataHoraNoFuso(new Date(baseDaProrrogacao.getTime() + 86_400_000), fuso).slice(0, 10);

  return (
    <>
      <TituloDaPagina
        titulo={orgao.name}
        trilha={[{ href: '/super-admin', rotulo: 'Órgãos' }]}
        midia={
          brasao ? (
            // biome-ignore lint/performance/noImgElement: URL cadastrada no Super Admin, de qualquer host.
            <img src={brasao} alt="" width={64} height={64} className="size-16 shrink-0 rounded-xl bg-white object-contain p-1 ring-1 ring-linha" />
          ) : (
            <Iniciais nome={orgao.name} tamanho="grande" />
          )
        }
        descricao={
          orgao.config
            ? `CNPJ ${orgao.config.cnpj} · ${orgao.config.municipio}/${orgao.config.uf} · Template ${
                NOMES_DOS_TEMPLATES[orgao.config.template] ?? orgao.config.template
              } v${orgao.config.templateVersao}`
            : undefined
        }
        acao={contrato ? <SeloDoContrato status={contrato.status} grande /> : undefined}
      >
        <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 font-mono text-sm text-tinta-suave ring-1 ring-linha ring-inset">
            <Icone nome="globo" className="size-4 text-tinta-fraca" />
            {orgao.slug}.{process.env.DOMINIO_VITRINES ?? '<vitrines>'}
          </span>
          {vitrine ? (
            <a
              href={vitrine}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-marca underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
            >
              Abrir a vitrine
              <Icone nome="externo" className="size-4" />
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          ) : null}
        </p>
      </TituloDaPagina>

      {/* Duas colunas enquanto couberem: o que mais se usa à esquerda, os domínios ao lado. */}
      <div className="mt-10 flex flex-wrap items-start gap-6">
        <div className="min-w-0 grow-[2] basis-[34rem] space-y-6">
          <Cartao id="titulo-contrato" titulo="Contrato" icone="documento">
            {contrato ? (
              <>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <SeloDoContrato status={contrato.status} />
                  {contrato.status === 'SUSPENSO' && contrato.suspensoEm && contrato.bloqueioEm ? (
                    <span className="text-sm text-tinta-suave">
                      Suspenso em {dataEHoraDoAviso(contrato.suspensoEm, fuso)}.{' '}
                      {bloqueado
                        ? 'O prazo venceu: o painel e o portal já estão bloqueados, e o aviso de bloqueio sai na próxima rodada dos avisos.'
                        : `Bloqueio em ${dataEHoraDoAviso(contrato.bloqueioEm, fuso)} (faltam ${diasAte(contrato.bloqueioEm, agora)} dias).`}
                    </span>
                  ) : null}
                  {contrato.status === 'BLOQUEADO' ? (
                    <span className="text-sm text-tinta-suave">
                      Painel bloqueado e portal com a página de indisponibilidade
                      {contrato.bloqueioEm ? ` desde ${dataEHoraDoAviso(contrato.bloqueioEm, fuso)}` : ''}.
                    </span>
                  ) : null}
                </div>
                {prazo && !bloqueado ? (
                  <div className="mt-4 max-w-md">
                    {/* A barra só ilustra: as datas estão no texto acima. */}
                    <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-amber-100">
                      <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(100, (prazo.dia / Math.max(prazo.total, 1)) * 100)}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-tinta-fraca">
                      Dia {prazo.dia} de {prazo.total}. Com o contrato suspenso, tudo segue funcionando até o bloqueio; os avisos saem a cada 10 dias.
                    </p>
                  </div>
                ) : null}
                <FormularioContrato orgaoId={orgao.id} statusAtual={contrato.status} />
                {contrato.status === 'SUSPENSO' || contrato.status === 'BLOQUEADO' ? (
                  <FormularioProrrogacao orgaoId={orgao.id} minimo={minimoDaProrrogacao} />
                ) : null}

                <section aria-labelledby="titulo-contatos-contrato" className="mt-6 border-t border-linha pt-5">
                  <h3 id="titulo-contatos-contrato" className="font-semibold text-tinta">
                    Contatos do contrato
                  </h3>
                  <p className="mt-1 mb-4 text-sm text-tinta-suave">
                    Indicados pela Câmara. Recebem os avisos de suspensão, junto com o responsável e os administradores do órgão.
                  </p>
                  <FormularioContatosDoContrato
                    orgaoId={orgao.id}
                    contatos={{
                      gestorNome: contrato.gestorNome ?? '',
                      gestorEmail: contrato.gestorEmail ?? '',
                      fiscalNome: contrato.fiscalNome ?? '',
                      fiscalEmail: contrato.fiscalEmail ?? '',
                    }}
                  />
                </section>

                <section aria-labelledby="titulo-avisos-contrato" className="mt-6 border-t border-linha pt-5">
                  <h3 id="titulo-avisos-contrato" className="mb-3 font-semibold text-tinta">
                    Avisos do contrato
                  </h3>
                  <AvisosDoContrato avisos={avisos} fuso={fuso} />
                </section>
              </>
            ) : (
              <p className="text-tinta-suave">Órgão sem contrato.</p>
            )}
          </Cartao>

          {orgao.config ? (
            <Cartao id="titulo-identidade" titulo="Identidade e tema" icone="escudo">
              <p className="-mt-1 mb-5 max-w-prose text-sm text-tinta-suave">
                O brasão e as cores aparecem no cabeçalho e no rodapé da vitrine e no topo do painel do órgão. O portal
                garante o contraste a partir das cores escolhidas.
              </p>
              <FormularioIdentidade
                orgaoId={orgao.id}
                nomeOficial={orgao.config.nomeOficial}
                corPrimaria={orgao.config.corPrimaria ?? CORES_PADRAO.primaria}
                corDestaque={orgao.config.corDestaque ?? CORES_PADRAO.destaque}
                brasao={brasao}
                temBrasaoEnviado={orgao.config.brasaoArquivoId !== null}
              />
            </Cartao>
          ) : null}

          {contrato ? (
            <Cartao id="titulo-modulos" titulo="Ouvidoria e e-SIC" icone="balao">
              <p className="-mt-1 mb-5 max-w-prose text-sm text-tinta-suave">
                No portal, ou em outro sistema que a Câmara já usa. No outro sistema, a vitrine leva o cidadão até lá; os
                protocolos recebidos pelo portal continuam na consulta e no painel até serem respondidos.
              </p>
              <FormularioModulos
                orgaoId={orgao.id}
                modulos={modulosDoContrato(contrato)}
                rotulos={ROTULOS_DOS_MODULOS}
                opcoes={OPCOES_DO_MODO}
              />
            </Cartao>
          ) : null}

          <Cartao
            id="titulo-acesso"
            titulo="Administradores e convites"
            icone="pessoas"
            extra={
              orgao.members.length > 0 ? (
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-tinta-suave tabular-nums">
                  {orgao.members.length} {orgao.members.length === 1 ? 'pessoa' : 'pessoas'}
                </span>
              ) : undefined
            }
          >
            {orgao.members.length > 0 ? (
              <ul className="-mt-2 divide-y divide-linha">
                {orgao.members.map((membro) => (
                  <li key={membro.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                    <Iniciais nome={membro.user.name} tamanho="pequeno" pessoa />
                    <div className="min-w-0 grow">
                      <p className="font-semibold text-tinta">{membro.user.name}</p>
                      <p className="truncate text-sm text-tinta-fraca">{membro.user.email}</p>
                    </div>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-tinta-suave">
                      {rotuloDoPapel(membro.role)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-tinta-suave">Ninguém aceitou convite ainda.</p>
            )}

            {orgao.invitations.length > 0 ? (
              <>
                <h3 className="mt-8 text-sm font-semibold text-tinta">Convites pendentes</h3>
                <ul className="mt-3 space-y-3">
                  {orgao.invitations.map((convite) => {
                    const expirado = convite.expiresAt <= agora;
                    const link = linkDoConvite(convite.id);
                    return (
                      <li key={convite.id} className="rounded-xl border border-linha bg-papel p-4">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                          <p className="flex min-w-0 items-center gap-2 font-semibold text-tinta">
                            <Icone nome="email" className="size-4 text-tinta-fraca" />
                            <span className="truncate">{convite.email}</span>
                          </p>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                              expirado ? 'bg-red-50 text-red-900 ring-red-200' : 'bg-white text-tinta-suave ring-linha'
                            }`}
                          >
                            {expirado ? 'Expirado' : `Válido até ${DATA.format(convite.expiresAt)}`}
                          </span>
                        </div>
                        {expirado ? null : (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <code className="min-w-0 grow rounded-lg bg-white px-3 py-2 font-mono text-xs break-all text-tinta-suave ring-1 ring-linha ring-inset">
                              {link}
                            </code>
                            <BotaoDeCopiar texto={link} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : null}

            <FormularioConvite orgaoId={orgao.id} />
          </Cartao>
        </div>

        <div className="min-w-0 grow basis-72">
          <Cartao id="titulo-dominios" titulo="Domínios próprios" icone="globo">
            {orgao.dominios.length > 0 ? (
              <ul className="-mt-2 divide-y divide-linha">
                {orgao.dominios.map((dominio) => (
                  <li key={dominio.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span className="font-mono text-sm break-all text-tinta">{dominio.host}</span>
                    {dominio.canonico ? (
                      <span className="rounded-full bg-marca-suave px-2.5 py-0.5 text-xs font-semibold text-marca ring-1 ring-blue-200 ring-inset">
                        Canônico
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-tinta-suave">Só o endereço padrão, por enquanto.</p>
            )}
          </Cartao>
        </div>
      </div>
    </>
  );
}
