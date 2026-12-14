import {
  CANAL_DA_OUVIDORIA,
  formatarProtocolo,
  obterManifestacao,
  PRAZO_DA_OUVIDORIA_DIAS,
  SITUACAO_DA_MANIFESTACAO,
  SITUACOES_EM_ABERTO,
  TIPO_DE_MANIFESTACAO,
} from '@portal/db';
import { diaNoFuso, fusoDaUf } from '@portal/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Aviso, CLASSE_LINK, Etiqueta } from '@/components/ui';
import { dataHora, textoDoParametro } from '@/lib/formatos';
import { obterMarcaDoOrgao, podeAtenderOuvidoria } from '@/lib/orgao';
import { situacaoDoPrazo, tomDaSituacao } from '@/lib/ouvidoria';
import { exigirOrgaoAtivo } from '@/lib/sessao';
import { arquivarDoPainel, iniciarAnaliseDoPainel, prorrogarDoPainel, responderDoPainel } from '../acoes';
import { FormularioDeAtendimento } from '@/components/FormularioDeAtendimento';

interface PaginaProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// A mesma checagem da página: para quem não pode, nem o título aparece (404).
export async function generateMetadata({ params }: PaginaProps): Promise<Metadata> {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderOuvidoria(papel)) return {};
  const manifestacao = await obterManifestacao(orgaoId, (await params).id);
  return manifestacao ? { title: `Manifestação ${formatarProtocolo(manifestacao.ano, manifestacao.numero, CANAL_DA_OUVIDORIA)}` } : {};
}

const DATA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

const AVISOS: Record<string, string> = {
  'em-analise': 'Análise iniciada. Você ficou como responsável.',
  prorrogada: 'Prazo prorrogado. O cidadão vê a nova data e a justificativa na consulta e, se informou e-mail, recebe um aviso.',
  respondida: 'Resposta registrada. O cidadão lê a resposta na consulta e, se informou e-mail, recebe um aviso.',
  arquivada: 'Manifestação arquivada. O cidadão vê o motivo na consulta e, se informou e-mail, recebe um aviso.',
};

function Paragrafos({ texto }: { texto: string }) {
  return (
    <div className="mt-2 space-y-3 whitespace-pre-line text-tinta-suave">
      {texto.split(/\n\s*\n/).map((paragrafo, indice) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: parágrafos de um texto que não muda nesta página.
        <p key={indice}>{paragrafo.trim()}</p>
      ))}
    </div>
  );
}

export default async function Atendimento({ params, searchParams }: PaginaProps) {
  const { orgaoId, papel } = await exigirOrgaoAtivo();
  if (!podeAtenderOuvidoria(papel)) notFound();
  const m = await obterManifestacao(orgaoId, (await params).id);
  if (!m) notFound();

  const marca = await obterMarcaDoOrgao(orgaoId);
  const fuso = fusoDaUf(marca?.uf ?? '');
  const hoje = diaNoFuso(new Date(), fuso);
  const aberta = SITUACOES_EM_ABERTO.includes(m.situacao);
  const prazo = situacaoDoPrazo(m.prazo, hoje);
  const feito = textoDoParametro((await searchParams).feito);
  const protocolo = formatarProtocolo(m.ano, m.numero, CANAL_DA_OUVIDORIA);

  return (
    <>
      <Link href="/ouvidoria" className="voltar">
        Ouvidoria
      </Link>
      <h1 className="titulo-da-pagina mt-3 font-mono">{protocolo}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-tinta-suave">
        <Etiqueta tom={tomDaSituacao(m.situacao)}>{SITUACAO_DA_MANIFESTACAO[m.situacao]}</Etiqueta>
        <span>{TIPO_DE_MANIFESTACAO[m.tipo].rotulo}</span>
        {m.responsavelNome ? <span>Responsável: {m.responsavelNome}</span> : null}
      </p>

      {feito && AVISOS[feito] ? (
        <div className="mt-4">
          <Aviso tipo="sucesso">{AVISOS[feito]}</Aviso>
        </div>
      ) : null}

      <section aria-labelledby="titulo-prazo" className="mt-6 cartao p-5 sm:p-6">
        <h2 id="titulo-prazo" className="text-lg font-semibold">
          Prazo
        </h2>
        <p className="mt-2 flex flex-wrap items-center gap-3">
          <span>
            {aberta ? 'Responder até' : 'Prazo era'} <strong>{DATA.format(m.prazo)}</strong>
          </span>
          {aberta ? <Etiqueta tom={prazo.tom}>{prazo.texto}</Etiqueta> : null}
        </p>
        {m.prorrogadaEm && m.justificativaProrrogacao ? (
          <div className="mt-3 text-sm text-tinta-suave">
            <p>Prorrogado em {dataHora(m.prorrogadaEm, fuso)}. Justificativa (aparece para o cidadão):</p>
            <Paragrafos texto={m.justificativaProrrogacao} />
          </div>
        ) : null}
      </section>

      <section aria-labelledby="titulo-manifestacao" className="mt-6 cartao p-5 sm:p-6">
        <h2 id="titulo-manifestacao" className="text-lg font-semibold">
          {m.assunto}
        </h2>
        <p className="mt-1 text-sm text-tinta-suave">Recebida em {dataHora(m.recebidaEm, fuso)} pelo portal.</p>
        <Paragrafos texto={m.mensagem} />
        <h3 className="mt-6 font-semibold">Manifestante</h3>
        {m.anonima ? (
          <p className="mt-1 text-tinta-suave">Sem identificação: a resposta fica só na consulta pelo protocolo e pela chave.</p>
        ) : (
          <dl className="mt-1 space-y-1 text-tinta-suave">
            <div className="flex flex-wrap gap-x-2">
              <dt className="font-medium">Nome:</dt>
              <dd>{m.nome}</dd>
            </div>
            {m.email ? (
              <div className="flex flex-wrap gap-x-2">
                <dt className="font-medium">E-mail:</dt>
                <dd>
                  <a href={`mailto:${m.email}`} className={CLASSE_LINK}>
                    {m.email}
                  </a>
                </dd>
              </div>
            ) : null}
            {m.telefone ? (
              <div className="flex flex-wrap gap-x-2">
                <dt className="font-medium">Telefone:</dt>
                <dd>{m.telefone}</dd>
              </div>
            ) : null}
          </dl>
        )}
        <p className="mt-3 text-sm text-tinta-suave">A identificação é protegida (Lei 13.460, art. 6º): não a repasse sem necessidade.</p>
      </section>

      {aberta ? (
        <>
          {m.situacao === 'RECEBIDA' ? (
            <section aria-labelledby="titulo-analise" className="mt-6 cartao p-5 sm:p-6">
              <h2 id="titulo-analise" className="text-lg font-semibold">
                Iniciar a análise
              </h2>
              <p className="mt-1 text-sm text-tinta-suave">Mostra ao cidadão que a manifestação está em análise e põe você como responsável.</p>
              <div className="mt-4">
                <FormularioDeAtendimento acao={iniciarAnaliseDoPainel} id={m.id} botao="Iniciar análise" variante="secundario" />
              </div>
            </section>
          ) : null}

          <section aria-labelledby="titulo-responder" className="mt-6 cartao p-5 sm:p-6">
            <h2 id="titulo-responder" className="text-lg font-semibold">
              Responder
            </h2>
            <div className="mt-4">
              <FormularioDeAtendimento
                acao={responderDoPainel}
                id={m.id}
                campo={{
                  name: 'resposta',
                  rotulo: 'Resposta ao cidadão',
                  ajuda: 'Conclui o atendimento. O cidadão lê a resposta na consulta pelo protocolo; ela não pode ser alterada depois.',
                  linhas: 8,
                  maximo: 10_000,
                }}
                botao="Enviar resposta"
              />
            </div>
          </section>

          {m.prorrogadaEm ? null : (
            <section aria-labelledby="titulo-prorrogar" className="mt-6 cartao p-5 sm:p-6">
              <h2 id="titulo-prorrogar" className="text-lg font-semibold">
                Prorrogar o prazo
              </h2>
              <div className="mt-4">
                <FormularioDeAtendimento
                  acao={prorrogarDoPainel}
                  id={m.id}
                  campo={{
                    name: 'justificativa',
                    rotulo: 'Justificativa',
                    ajuda: `Mais ${PRAZO_DA_OUVIDORIA_DIAS} dias, uma vez só (Lei 13.460, art. 16). O cidadão lê a justificativa na consulta.`,
                    linhas: 3,
                    maximo: 2000,
                  }}
                  botao={`Prorrogar por mais ${PRAZO_DA_OUVIDORIA_DIAS} dias`}
                  variante="secundario"
                />
              </div>
            </section>
          )}

          <section aria-labelledby="titulo-arquivar" className="mt-6 cartao p-5 sm:p-6">
            <h2 id="titulo-arquivar" className="text-lg font-semibold">
              Arquivar
            </h2>
            <div className="mt-4">
              <FormularioDeAtendimento
                acao={arquivarDoPainel}
                id={m.id}
                campo={{
                  name: 'motivo',
                  rotulo: 'Motivo do arquivamento',
                  ajuda: 'Encerra sem resposta de mérito: manifestação repetida, sem elementos para apurar, fora da competência da Câmara... O cidadão lê o motivo na consulta.',
                  linhas: 3,
                  maximo: 2000,
                }}
                botao="Arquivar"
                variante="secundario"
              />
            </div>
          </section>
        </>
      ) : (
        <section aria-labelledby="titulo-conclusao" className="mt-6 cartao p-5 sm:p-6">
          <h2 id="titulo-conclusao" className="text-lg font-semibold">
            {m.situacao === 'RESPONDIDA' ? 'Resposta enviada' : 'Motivo do arquivamento'}
          </h2>
          {m.concluidaEm ? (
            <p className="mt-1 text-sm text-tinta-suave">
              Em {dataHora(m.concluidaEm, fuso)}
              {m.responsavelNome ? `, por ${m.responsavelNome}` : ''}.
            </p>
          ) : null}
          {m.resposta ? <Paragrafos texto={m.resposta} /> : null}
        </section>
      )}
    </>
  );
}
